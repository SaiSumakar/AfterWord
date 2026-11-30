import { initializeContainer } from "@/di/container";

export async function initializeApp(): Promise<void> {
  await initializeContainer();
}
