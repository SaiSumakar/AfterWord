import { useNoteStore, type NoteState } from "@/features/notes/stores/note.store";

export type UseNotesResult = Pick<
  NoteState,
  | "notes"
  | "isLoading"
  | "error"
  | "fetchNotes"
  | "fetchNoteById"
  | "fetchNotesByBookId"
  | "fetchNotesByTagId"
  | "createNote"
  | "createNoteWithImages"
  | "updateNote"
  | "updateNoteWithImages"
  | "deleteNote"
>;

export function useNotes(): UseNotesResult {
  const notes = useNoteStore((state) => state.notes);
  const isLoading = useNoteStore((state) => state.isLoading);
  const error = useNoteStore((state) => state.error);
  const fetchNotes = useNoteStore((state) => state.fetchNotes);
  const fetchNoteById = useNoteStore((state) => state.fetchNoteById);
  const fetchNotesByBookId = useNoteStore((state) => state.fetchNotesByBookId);
  const fetchNotesByTagId = useNoteStore((state) => state.fetchNotesByTagId);
  const createNote = useNoteStore((state) => state.createNote);
  const createNoteWithImages = useNoteStore(
    (state) => state.createNoteWithImages,
  );
  const updateNote = useNoteStore((state) => state.updateNote);
  const updateNoteWithImages = useNoteStore(
    (state) => state.updateNoteWithImages,
  );
  const deleteNote = useNoteStore((state) => state.deleteNote);

  return {
    notes,
    isLoading,
    error,
    fetchNotes,
    fetchNoteById,
    fetchNotesByBookId,
    fetchNotesByTagId,
    createNote,
    createNoteWithImages,
    updateNote,
    updateNoteWithImages,
    deleteNote,
  };
}