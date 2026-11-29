# Formula references

Registry version 1 includes 60 calculators. The code carries input labels and output units, and numerical tests use fixed expected values. Additional agronomic validation is pending. The interface labels entries without supporting references as independently unverified calculations or estimates.

- Formulas 25–28 use weight multiplied by the percentage on the fertilizer label. Nitrogen, phosphate reported as P₂O₅, and potash reported as K₂O use their respective label bases. The sum is the total labeled mass of those components. [University of Minnesota Extension, Interpreting soil tests for fruit and vegetable crops](https://extension.umn.edu/agriculture/specialty-crops/interpreting-soil-tests-for-fruit-and-vegetable-crops)
- Formula 34 uses ETc = Kc × ET₀ under standard crop conditions and expects the caller to provide local ET₀ and a suitable Kc. [FAO Irrigation and Drainage Paper 56, Chapter 6](https://www.fao.org/4/x0490e/x0490e0b.htm)
- Formulas 49–51 and 55 use enterprise budgeting relationships among production costs, receipts, net returns, and break-even price. [Penn State Extension, Budgeting for Agricultural Decision Making](https://extension.psu.edu/budgeting-for-agricultural-decision-making)
- Irrigation formula 35 is a simplified ETc minus effective rain estimate. Soil moisture storage, rooting depth and delivery efficiency are outside this model. Fertilizer calculations 23, 24 and 29 require a user-supplied dose.
- The planting planner counts centers from the near margin through the far boundary, using inclusive endpoints and a tolerance for decimal representation. Nursery seed purchases use ceilings. Germination and subsequent survival probabilities are multiplied. Real establishment can vary.

Perubahan V1 lanjutan mempertahankan keluaran dan pengujian regresi untuk seluruh 60 rumus.
