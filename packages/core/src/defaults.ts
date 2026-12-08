import type { Settings } from "@easyq/contracts"

/** Settings a new business starts with. */
export const DEFAULT_SETTINGS: Settings = {
  holdTimeSeconds: 120,
  almostTurnPosition: 2,
  maxQueueSize: null,
  openingHours: [],
  welcomeMessage: "",
  moveBackPlaces: 3,
  targetWaitMinutes: 10,
  pushAlerts: true,
  counterSound: true,
}
