CREATE UNIQUE INDEX "Evidence_storageRef_key"
  ON "Evidence"("storageRef");

COMMENT ON COLUMN "Evidence"."storageRef" IS
  'Opaque private object pathname. Never store a public or presigned URL here.';
