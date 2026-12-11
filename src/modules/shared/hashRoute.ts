import { AppRoute, MissionId } from "./types";

const VALID_ROUTES = new Set<AppRoute>([
  "landing",
  "onboarding",
  "hub",
  "lab",
  "architecture",
  "progress",
  "settings",
]);

const VALID_MISSIONS = new Set<MissionId>([
  "M01",
  "M02",
  "M03",
  "M04",
  "M05",
  "M06",
  "M07",
  "M08",
  "M09",
  "M10",
]);

export interface ParsedHashRoute {
  route: AppRoute;
  missionId?: MissionId;
}

/**
 * Parses URL hashes such as "#hub", "#lab/M04", "#/progress", or "#settings"
 * to support direct navigation, page refresh preservation, and browser history.
 */
export function parseHashRoute(hash: string): ParsedHashRoute | null {
  const cleaned = hash.replace(/^#\/?/, "").trim();
  if (!cleaned) return null;

  const [rawRoute, rawMission] = cleaned.split("/");
  const routeKey = rawRoute.toLowerCase() as AppRoute;
  if (!VALID_ROUTES.has(routeKey)) {
    return null;
  }

  if (routeKey === "lab" && rawMission) {
    const missionKey = rawMission.toUpperCase() as MissionId;
    if (VALID_MISSIONS.has(missionKey)) {
      return { route: "lab", missionId: missionKey };
    }
  }

  return { route: routeKey };
}

/**
 * Formats an application route (and active mission when in the lab) into a canonical URL hash.
 */
export function formatHashRoute(route: AppRoute, missionId: MissionId): string {
  if (route === "lab") {
    return `#lab/${missionId}`;
  }
  return `#${route}`;
}
