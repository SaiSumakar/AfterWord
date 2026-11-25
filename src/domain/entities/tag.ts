export interface Tag {
  id: string;
  name: string;
  color: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTagDTO {
  name: string;
  color?: string | null;
}

export interface UpdateTagDTO {
  name?: string;
  color?: string | null;
}
