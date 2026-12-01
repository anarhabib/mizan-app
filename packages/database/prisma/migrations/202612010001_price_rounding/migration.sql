-- Existing organizations keep unrounded prices (step 0).
ALTER TABLE "mizan"."Organization"
    ADD COLUMN "priceRoundingStep" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "priceRoundingMode" TEXT NOT NULL DEFAULT 'NEAREST',
    ADD CONSTRAINT "Organization_priceRounding_check" CHECK (
        "priceRoundingStep" IN (0, 1, 5, 10)
        AND "priceRoundingMode" IN ('NEAREST', 'UP', 'DOWN')
    );
