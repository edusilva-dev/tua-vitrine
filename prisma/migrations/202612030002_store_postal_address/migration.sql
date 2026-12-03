ALTER TABLE "Store"
  ADD COLUMN "postalCode" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "addressNumber" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "addressComplement" TEXT NOT NULL DEFAULT '',
  ALTER COLUMN "showFullAddress" SET DEFAULT true,
  ALTER COLUMN "directoryOptIn" SET DEFAULT true;

-- Quem já preencheu o perfil mantém a escolha feita quando as opções começavam desligadas.
UPDATE "Store"
SET "showFullAddress" = true, "directoryOptIn" = true
WHERE "city" = '' AND "addressLine" = '';
