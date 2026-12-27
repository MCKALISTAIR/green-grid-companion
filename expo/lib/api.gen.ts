// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface FindGridAreaInput {
  latitude: number;
  longitude: number;
}
export interface FindGridAreaOutput {
  regionId: number;
  regionName: string;
  postcode: string;
}
export function findGridArea(input: FindGridAreaInput): Promise<FindGridAreaOutput> {
  return api.get<FindGridAreaOutput>(`/api/public/grid-area` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetAppLinksOutput {
  privacy: string;
  terms: string;
  help: string;
}
export function getAppLinks(): Promise<GetAppLinksOutput> {
  return api.get<GetAppLinksOutput>(`/api/public/app-links`);
}

export interface GetGridForecastInput {
  regionId: number;
}
export interface GetGridForecastOutput {
  slots: {
    from: string;
    to: string;
    intensity: number;
    band: "very low" | "low" | "moderate" | "high" | "very high" | "__unknown__";
  }[];
}
export function getGridForecast(input: GetGridForecastInput): Promise<GetGridForecastOutput> {
  return api.get<GetGridForecastOutput>(`/api/public/grid-forecast` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"slots":{"items":{"props":{"band":{"enum":["very low","low","moderate","high","very high"]}}}}}}) as GetGridForecastOutput);
}

export interface GetGridNowInput {
  regionId?: number;
  postcode?: string;
  estimate?: boolean;
}
export interface GetGridNowOutput {
  regionId: number;
  regionName: string;
  from: string;
  to: string;
  intensity: number;
  band: "very low" | "low" | "moderate" | "high" | "very high" | "__unknown__";
  mix: {
    fuel: string;
    percent: number;
  }[];
  estimate?: {
    source: string;
    asOf: string;
  };
}
export function getGridNow(input: GetGridNowInput = {}): Promise<GetGridNowOutput> {
  return api.get<GetGridNowOutput>(`/api/public/grid-now` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"band":{"enum":["very low","low","moderate","high","very high"]}}}) as GetGridNowOutput);
}

export interface ListGridRegionsOutput {
  regions: {
    regionId: number;
    regionName: string;
    intensity: number;
    band: "very low" | "low" | "moderate" | "high" | "very high" | "__unknown__";
  }[];
}
export function listGridRegions(): Promise<ListGridRegionsOutput> {
  return api.get<ListGridRegionsOutput>(`/api/public/grid-regions`).then((data) => _knownEnums(data, {"props":{"regions":{"items":{"props":{"band":{"enum":["very low","low","moderate","high","very high"]}}}}}}) as ListGridRegionsOutput);
}

export interface StopOldAppPushInput {
  deviceToken: string;
}
export interface StopOldAppPushOutput {
  stopped: boolean;
}
export function stopOldAppPush(input: StopOldAppPushInput): Promise<StopOldAppPushOutput> {
  return api.post<StopOldAppPushOutput>(`/api/public/old-app-push`, input);
}
