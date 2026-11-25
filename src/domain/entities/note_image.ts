export interface NoteImage {
  id: string;
  noteId: string;
  imageUri: string;
  fileName: string;
  width: number | null;
  height: number | null;
  fileSize: number;
  mimeType: string;
  position: number;
  createdAt: Date;
}

export interface CreateNoteImageDTO {
  noteId: string;
  imageUri: string;
  fileName: string;
  width?: number | null;
  height?: number | null;
  fileSize: number;
  mimeType: string;
  position?: number;
}

export interface UpdateNoteImageDTO {
  id: string;
  noteId?: string;
  imageUri?: string;
  fileName?: string;
  width?: number | null;
  height?: number | null;
  fileSize?: number;
  mimeType?: string;
  position?: number;
}
