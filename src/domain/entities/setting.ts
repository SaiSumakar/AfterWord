export interface Setting {
  key: string;
  value: string;
  updatedAt: Date;
}

export interface UpsertSettingDTO {
  key: string;
  value: string;
}
