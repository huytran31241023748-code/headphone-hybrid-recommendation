const assert = require("node:assert/strict");
const fs = require("node:fs");
const { recommendContentBased, normalizeProducts } = require("./cbf");

const products = JSON.parse(fs.readFileSync("./products.json", "utf8"));
const ratings = [
  { user_id: "U001", product_id: "HP001", rating: 5 },
  { user_id: "U001", product_id: "HP007", rating: 4 },
  { user_id: "U002", product_id: "HP002", rating: 5 }
];

const result = recommendContentBased({ userId: "U001", products, ratings, topN: 5 });
assert.equal(result.status, "OK");
assert.ok(result.recommendations.length <= 5);
assert.ok(result.recommendations.every(x => x.product_id !== "HP001" && x.product_id !== "HP007"));
assert.ok(result.recommendations.every(x => x.score >= 0 && x.score <= 1));
assert.ok(result.recommendations.every((x, i, a) => i === 0 || a[i-1].score >= x.score));

const newUser = recommendContentBased({ userId: "U999", products, ratings });
assert.equal(newUser.status, "NEW_USER");
assert.equal(newUser.recommendations.length, 0);

const noPositive = recommendContentBased({
  userId: "U003", products,
  ratings: [{ user_id: "U003", product_id: "HP001", rating: 3 }]
});
assert.equal(noPositive.status, "NO_POSITIVE_HISTORY");

assert.throws(() => normalizeProducts([
  ...products,
  { ...products[0] }
]), /Duplicate product_id/);

assert.throws(() => recommendContentBased({
  userId: "U004", products,
  ratings: [{ user_id: "U004", product_id: "HP001", rating: 5.5 }]
}), /integer from 1 to 5/);

console.log("PASS: CBF basic flow, Top-N, exclusion, cold-start and validation.");
console.log(JSON.stringify(result.recommendations, null, 2));
