import { queryOne } from "@/lib/db";

// SQL condition: test `t` is marked paid, i.e. sold as an individual set in an active package (admin's "make paid").
// Category-wide packages never lock a set by themselves: they are only created to buy all the paid sets of a category
// at once, and outlive them when the admin makes every set free again.
export const GATED_SQL = `EXISTS (SELECT 1 FROM package_tests pt JOIN packages p ON p.id = pt.package_id WHERE pt.test_id = t.id AND p.is_active = 1)`;

// A paid test is locked until the customer holds a live (approved, unexpired)
// purchase of a package that includes it (by category or as an individual set). Other sets are free.
export async function hasTestAccess(userId, testId) {
  const row = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM tests t WHERE t.id = ? AND ${GATED_SQL}) AS gated,
       (SELECT COUNT(*) FROM purchases pu JOIN tests t ON t.id = ?
          WHERE pu.user_id = ? AND pu.status = 'active' AND pu.expires_at > NOW()
            AND (EXISTS (SELECT 1 FROM package_categories pc WHERE pc.package_id = pu.package_id AND pc.category_id = t.category_id)
              OR EXISTS (SELECT 1 FROM package_tests pt WHERE pt.package_id = pu.package_id AND pt.test_id = t.id))) AS owned`,
    [testId, testId, userId]
  );
  return Number(row.gated) === 0 || Number(row.owned) > 0;
}

// SQL condition: the category in `column` holds at least one paid set. Its PDFs are then for buyers only.
export const categoryGatedSql = (column) => `EXISTS (SELECT 1 FROM tests t WHERE t.category_id = ${column} AND ${GATED_SQL})`;

// A category's PDFs are free unless the category has a paid set; then the customer needs a live purchase of a
// package that includes the category or one of its sets.
export async function hasCategoryPdfAccess(userId, categoryId) {
  const row = await queryOne(
    `SELECT ${categoryGatedSql("?")} AS gated,
       EXISTS (SELECT 1 FROM purchases pu
          WHERE pu.user_id = ? AND pu.status = 'active' AND pu.expires_at > NOW()
            AND (EXISTS (SELECT 1 FROM package_categories pc WHERE pc.package_id = pu.package_id AND pc.category_id = ?)
              OR EXISTS (SELECT 1 FROM package_tests pt JOIN tests t ON t.id = pt.test_id WHERE pt.package_id = pu.package_id AND t.category_id = ?))) AS owned`,
    [categoryId, userId, categoryId, categoryId]
  );
  return Number(row.gated) === 0 || Number(row.owned) > 0;
}
