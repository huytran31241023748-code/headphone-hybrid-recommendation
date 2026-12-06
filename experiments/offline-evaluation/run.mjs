import {readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {scoreContentBased} from "./src/recommendation/cbf.js";
import {buildHybridRecommendations} from "./src/recommendation/hybrid-pipeline.js";
import {rankRecommendations} from "./src/recommendation/ranker.js";
import ubcf from "./modules-pr8/ubcf.cjs";
import evaluation from "./modules-pr8/evaluation.cjs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  throw new Error("Cách chạy: node run.mjs du-lieu.json ket-qua");
}
const data = JSON.parse(await readFile(input,"utf8"));
const {dataKind, products, train, validation, test} = data;
if (!["demo","official"].includes(dataKind) ||
    ![products,train,validation,test].every(value => Array.isArray(value) && value.length)) {
  throw new Error("Cần dataKind (demo hoặc official), products, train, validation và test.");
}
if (dataKind === "demo" && !resolve(output).split(/[\\/]/).at(-1).includes("demo")) {
  throw new Error("Dùng tên đầu ra có chữ demo để nhận diện kết quả dữ liệu mẫu.");
}

const productIds = products.map(p => p.product_id);
const catalog = new Set(productIds);
if (catalog.size !== products.length || productIds.some(id => typeof id !== "string" || !id.trim())) {
  throw new Error("Mã sản phẩm phải là chuỗi có giá trị và duy nhất.");
}
const seen = new Set();
for (const ratings of [train,validation,test]) {
  for (const {user_id,product_id,rating} of ratings) {
    if (typeof user_id !== "string" || !user_id.trim() || !catalog.has(product_id) ||
        !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error("Đánh giá sai định dạng hoặc mã sản phẩm nằm ngoài danh mục.");
    }
    const key = JSON.stringify([user_id,product_id]);
    if (seen.has(key)) throw new Error("Cặp người dùng–sản phẩm trùng trong dữ liệu chia tập.");
    seen.add(key);
  }
}

const limit = 5;
const threshold = 4;
const minCommon = 3;
const kOptions = [5, 10, 20];
const alphaOptions = [0.25, 0.5, 0.75];
const trainedUsers = new Set(train.map(row => row.user_id));
const relevantUsers = rows => [...new Set(rows.filter(
  row => row.rating >= threshold && trainedUsers.has(row.user_id)
).map(row => row.user_id))].sort();

function recommend(method, userId, k, alpha) {
  const base = {userId, products, ratings:train};
  if (method === "CBF") {
    const cbf = scoreContentBased(base);
    return {recommendations:rankRecommendations({scores:cbf.scores,limit}), status:cbf.status, fallback_used:false};
  }
  const cf = ubcf.recommendUserBased({
    userId,trainRatings:train,candidateProductIds:productIds,
    params:{minCommon,k},topN:null,includeDetails:true
  });
  const ubcfScores = cf.recommendations.map(item => ({
    product_id:item.product_id,score: Math.min(5,Math.max(1,item.details.raw_prediction))
  }));
  if (method === "UBCF") {
    return {recommendations:rankRecommendations({scores:ubcfScores,limit}), status:cf.status, fallback_used:false};
  }
  const combined = buildHybridRecommendations({
    ...base,cbfScores:scoreContentBased(base).scores,ubcfScores,alpha,limit,allowFallback:false
  });
  return {recommendations:combined.items,status:combined.status,fallback_used:combined.fallback_used};
}

function run(method, split, evaluationRows, k, alpha) {
  const userIds = relevantUsers(evaluationRows);
  if (!userIds.length) throw new Error("Tập "+split+" không có người dùng đủ điều kiện.");
  const result = evaluation.evaluateMethod({
    userIds,recommendFn:userId=>recommend(method,userId,k,alpha),
    testRatings:evaluationRows,k:limit,relevantThreshold:threshold
  });
  return {split,method,k_neighbors:k,min_common:k===null?null:minCommon,alpha,
    users_excluded:[...new Set(evaluationRows.map(row=>row.user_id))].length-userIds.length,...result};
}

const order = (a,b) => b.summary.precision_at_k-a.summary.precision_at_k ||
  b.summary.recall_at_k-a.summary.recall_at_k;
const tuningK = kOptions.map(k=>run("UBCF","Validation",validation,k,null)).sort(order);
const k = tuningK[0].k_neighbors;
const tuningAlpha = alphaOptions.map(alpha=>run("Weighted Hybrid","Validation",validation,k,alpha)).sort(order);
const alpha = tuningAlpha[0].alpha;
const results = [run("CBF","Test",test,null,null),run("UBCF","Test",test,k,null),
  run("Weighted Hybrid","Test",test,k,alpha)];

const csvCell = value => value == null ? "" : '"' + String(value).replaceAll('"','""') + '"';
const csvRows = [["data_kind","split","method","k_neighbors","min_common","alpha","users_evaluated",
  "users_excluded","precision_at_5","recall_at_5","time_ms_per_user_mean","return_rate","status_counts"]];
for (const row of [...tuningK,...tuningAlpha,...results]) {
  const s = row.summary;
  csvRows.push([dataKind,row.split,row.method,row.k_neighbors,row.min_common,row.alpha,s.users_evaluated,
    row.users_excluded,s.precision_at_k,s.recall_at_k,s.time_ms_per_user_mean,s.return_rate,JSON.stringify(s.status_counts)]);
}
await writeFile(output+".csv","\uFEFF"+csvRows.map(row=>row.map(csvCell).join(",")).join("\n")+"\n",{flag:"wx"});
await writeFile(output+".json",JSON.stringify({dataKind,k,alpha,tuningK,tuningAlpha,results},null,2)+"\n",{flag:"wx"});
console.log("Đã ghi " + output + ".csv và " + output + ".json ("+dataKind+").");
