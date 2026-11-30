import { create } from "zustand";

import { container } from "@/di/container";
import type {
  CreateNoteDTO,
  CreateNoteWithImagesDTO,
  NoteWithDetails,
  UpdateNoteDTO,
  UpdateNoteWithImagesDTO,
} from "@/domain/entities/note";

export interface NoteState {
  notes: NoteWithDetails[];
  isLoading: boolean;
  error: string | null;
  fetchNotes: () => Promise<NoteWithDetails[]>;
  fetchNoteById: (id: string) => Promise<NoteWithDetails>;
  fetchNotesByBookId: (bookId: string) => Promise<NoteWithDetails[]>;
  fetchNotesByTagId: (tagId: string) => Promise<NoteWithDetails[]>;
  createNote: (data: CreateNoteDTO) => Promise<NoteWithDetails>;
  createNoteWithImages: (
    data: CreateNoteWithImagesDTO,
  ) => Promise<NoteWithDetails>;
  updateNote: (data: UpdateNoteDTO) => Promise<NoteWithDetails>;
  updateNoteWithImages: (
    data: UpdateNoteWithImagesDTO,
  ) => Promise<NoteWithDetails>;
  deleteNote: (id: string) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred.";
}

export const useNoteStore = create<NoteState>((set) => {
  let activeRequests = 0;

  const run = async <T>(operation: () => Promise<T>): Promise<T> => {
    activeRequests += 1;
    set({ isLoading: true, error: null });

    try {
      return await operation();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    } finally {
      activeRequests -= 1;
      set({ isLoading: activeRequests > 0 });
    }
  };

  const upsertNote = (note: NoteWithDetails): void => {
    set((state) => {
      const exists = state.notes.some(({ id }) => id === note.id);
      return {
        notes: exists
          ? state.notes.map((existingNote) =>
              existingNote.id === note.id ? note : existingNote,
            )
          : [...state.notes, note],
      };
    });

  };

  const upsertNotes = (notes: NoteWithDetails[]): void => {
    set((state) => {
      const notesById = new Map(state.notes.map((note) => [note.id, note]));
      for (const note of notes) {
        notesById.set(note.id, note);
      }

      return { notes: Array.from(notesById.values()) };
    });
  };

  return {
    notes: [],
    isLoading: false,
    error: null,

    fetchNotes: () =>
      run(async () => {
        const notes = await container.noteService.getAllNotes();
        set({ notes });
        return notes;
      }),

    fetchNoteById: (id) =>
      run(async () => {
        const note = await container.noteService.getNoteById(id);
        upsertNote(note);
        return note;
      }),

    fetchNotesByBookId: (bookId) =>
      run(async () => {
        const notes = await container.noteService.getNotesByBookId(bookId);
        const normalizedBookId = bookId.trim();
        set((state) => ({
          notes: [
            ...state.notes.filter((note) => note.bookId !== normalizedBookId),
            ...notes,
          ],
        }));
        return notes;
      }),

    fetchNotesByTagId: (tagId) =>
      run(async () => {
        const notes = await container.noteService.getNotesByTagId(tagId);
        upsertNotes(notes);
        return notes;
      }),

    createNote: (data) =>
      run(async () => {
        const note = await container.noteService.createNote(data);
        upsertNote(note);
        return note;
      }),

    createNoteWithImages: (data) =>
      run(async () => {
        const note = await container.noteService.createNoteWithImages(data);
        upsertNote(note);
        return note;
      }),

    updateNote: (data) =>
      run(async () => {
        const note = await container.noteService.updateNote(data);
        upsertNote(note);
        return note;
      }),

    updateNoteWithImages: (data) =>
      run(async () => {
        const note = await container.noteService.updateNoteWithImages(data);
        upsertNote(note);
        return note;
      }),

    deleteNote: (id) =>
      run(async () => {
        await container.noteService.deleteNote(id);
        set((state) => ({
          notes: state.notes.filter((note) => note.id !== id.trim()),
        }));
      }),
  };
});