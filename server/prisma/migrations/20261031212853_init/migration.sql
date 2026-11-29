/*
  Warnings:

  - A unique constraint covering the columns `[eventId]` on the table `WebhookEvent` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_eventId_key" ON "WebhookEvent"("eventId");
