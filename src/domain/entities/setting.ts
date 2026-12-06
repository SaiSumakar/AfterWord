import type { SettingKey } from "../settings/setting-keys";
import type { SettingValueMap } from "../settings/setting.types";

export type Setting<K extends SettingKey = SettingKey> = {
  [P in K]: {
    key: P;
    value: SettingValueMap[P];
    updatedAt: Date;
  };
}[K];

export type UpsertSettingDTO<K extends SettingKey = SettingKey> = {
  [P in K]: {
    key: P;
    value: SettingValueMap[P];
  };
}[K];
