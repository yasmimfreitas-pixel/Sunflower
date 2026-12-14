import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Star, Trash2 } from 'lucide-react';
import { getTodayDateKey, useCopilot } from '../lib/store';
import { BLUEPRINT_LIMITS, type ReadingBook } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

type RatingFilter = 'all' | '5' | '4' | '3' | 'low';

function formatFinishedDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
  const dt = new Date(`${dateStr}T12:00:00`);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  size?: 'sm' | 'md';
  labelPrefix?: string;
}

const StarRatingInput: React.FC<StarRatingInputProps> = ({
  value,
  onChange,
  size = 'md',
  labelPrefix = 'Avaliar com',
}) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayRating = hovered ?? value;
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const btnSize = size === 'sm' ? 'min-h-[38px] min-w-[34px] px-1' : 'min-h-[44px] min-w-[44px] px-1.5';

  return (
    <div
      className="inline-flex items-center"
      role="radiogroup"
      aria-label="Nota em estrelas de 1 a 5"
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= displayRating;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${labelPrefix} ${star} ${star === 1 ? 'estrela' : 'estrelas'}`}
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            className={`${btnSize} rounded-lg inline-flex items-center justify-center transition-transform active:scale-90 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2`}
          >
            <Star
              className={iconSize}
              style={{
                color: filled ? '#D4A024' : 'var(--text-secondary)',
                fill: filled ? '#F3D26B' : 'transparent',
                opacity: filled ? 1 : 0.45,
              }}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
};

interface BookCardProps {
  book: ReadingBook;
  onUpdateRating: (bookId: string, rating: number) => Promise<void>;
  onUpdateNotes: (bookId: string, notes: string) => Promise<void>;
  onDelete: (bookId: string) => Promise<void>;
}

const BookCard: React.FC<BookCardProps> = ({
  book,
  onUpdateRating,
  onUpdateNotes,
  onDelete,
}) => {
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(book.notes || '');

  useEffect(() => {
    if (!editingNote) {
      setDraftNote(book.notes || '');
    }
  }, [book.notes, editingNote]);

  const handleSaveNote = async () => {
    const trimmed = draftNote.trim().slice(0, BLUEPRINT_LIMITS.BOOK_NOTES_MAX);
    setEditingNote(false);
    if (trimmed !== (book.notes || '')) {
      await onUpdateNotes(book.id, trimmed);
    }
  };

  const formattedDate = formatFinishedDate(book.finishedDate);

  return (
    <article
      className="rounded-2xl border p-5 space-y-3 flex flex-col justify-between"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-lg font-semibold font-display leading-snug break-words">
              {book.title}
            </h2>
            {(book.author || formattedDate) && (
              <p className="text-xs flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                {book.author && <span>{book.author}</span>}
                {book.author && formattedDate && <span aria-hidden="true">·</span>}
                {formattedDate && <span className="tabular-nums">{formattedDate}</span>}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void onDelete(book.id)}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            aria-label={`Remover ${book.title}`}
          >
            <Trash2 className="w-4 h-4 opacity-60" />
          </button>
        </div>

        {/* 1-5 Star Rating Row */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <StarRatingInput
            value={book.rating}
            onChange={(nextRating) => void onUpdateRating(book.id, nextRating)}
            size="sm"
            labelPrefix={`Alterar nota de ${book.title} para`}
          />
          <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {book.rating}/5
          </span>
        </div>

        {/* Optional Reflection Note */}
        {editingNote ? (
          <div className="space-y-2 pt-1">
            <textarea
              rows={2}
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BOOK_NOTES_MAX}
              placeholder="O que você achou ou quer lembrar deste livro?"
              className="w-full rounded-xl border px-3 py-2 text-sm resize-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent)',
              }}
              autoFocus
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveNote();
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftNote(book.notes || '');
                  setEditingNote(false);
                }}
                className="px-3 py-1.5 rounded-lg text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveNote()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Salvar nota
              </button>
            </div>
          </div>
        ) : book.notes ? (
          <button
            type="button"
            onClick={() => setEditingNote(true)}
            className="w-full text-left text-sm leading-relaxed rounded-xl px-3 py-2 transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-secondary)',
            }}
          >
            {book.notes}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setEditingNote(true)}
            className="text-xs hover:underline py-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            + Adicionar anotação sobre o livro
          </button>
        )}
      </div>
    </article>
  );
};

export const ReadingView: React.FC = () => {
  const { books, addBook, updateBookRating, updateBookNotes, deleteBook } = useCopilot();

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [finishedDate, setFinishedDate] = useState(getTodayDateKey());
  const [notes, setNotes] = useState('');

  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const averageRating = useMemo(() => {
    if (books.length === 0) return 0;
    const sum = books.reduce((acc, b) => acc + b.rating, 0);
    return sum / books.length;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (ratingFilter === '5' && b.rating !== 5) return false;
      if (ratingFilter === '4' && b.rating !== 4) return false;
      if (ratingFilter === '3' && b.rating !== 3) return false;
      if (ratingFilter === 'low' && b.rating > 2) return false;
      if (q) {
        const matchesTitle = b.title.toLowerCase().includes(q);
        const matchesAuthor = b.author.toLowerCase().includes(q);
        if (!matchesTitle && !matchesAuthor) return false;
      }
      return true;
    });
  }, [books, ratingFilter, searchQuery]);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await addBook({
      title,
      author,
      rating,
      finishedDate,
      notes,
    });
    setTitle('');
    setAuthor('');
    setRating(5);
    setFinishedDate(getTodayDateKey());
    setNotes('');
    setShowAddForm(false);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-10 space-y-6 pb-28 md:pb-12">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold font-display inline-flex items-center gap-2.5">
            <CuteGhostIcon variant="reading" className="w-8 h-8 shrink-0" />
            Leitura
          </h1>
          <p className="text-sm tabular-nums flex flex-wrap items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
            {books.length === 0 ? (
              <span>Seu diário calmo de livros lidos e avaliações de 1 a 5 estrelas.</span>
            ) : (
              <>
                <span>
                  {books.length} {books.length === 1 ? 'livro lido' : 'livros lidos'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Média {averageRating.toFixed(1).replace('.', ',')} ★</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Registrar livro
        </button>
      </header>

      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddBook(e)}
          className="rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Título do livro
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Pequena Coreografia do Adeus"
                maxLength={BLUEPRINT_LIMITS.BOOK_TITLE_MAX}
                className="w-full rounded-xl border px-4 py-2.5 text-base"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
                autoFocus
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Autor(a) (opcional)
              </span>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ex.: Aline Bei"
                maxLength={BLUEPRINT_LIMITS.BOOK_AUTHOR_MAX}
                className="w-full rounded-xl border px-4 py-2.5 text-base"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="space-y-1">
              <span className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Sua nota (1 a 5 estrelas)
              </span>
              <div className="flex items-center gap-3">
                <StarRatingInput value={rating} onChange={setRating} size="md" />
                <span className="text-sm font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {rating} / 5
                </span>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Concluído em
              </span>
              <input
                type="date"
                value={finishedDate}
                onChange={(e) => setFinishedDate(e.target.value)}
                className="w-full rounded-xl border px-4 py-2.5 text-sm tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Impressões ou citação favorita (opcional)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BOOK_NOTES_MAX}
              placeholder="Uma lembrança curta sobre como foi essa leitura..."
              className="w-full rounded-xl border px-4 py-2.5 text-sm resize-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl px-4 py-2 min-h-[40px] text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl px-5 py-2 min-h-[40px] text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Salvar livro
            </button>
          </div>
        </form>
      )}

      {books.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border self-start"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            role="group"
            aria-label="Filtrar por estrelas"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: '5', label: '5 ★' },
                { id: '4', label: '4 ★' },
                { id: '3', label: '3 ★' },
                { id: 'low', label: '1–2 ★' },
              ] as Array<{ id: RatingFilter; label: string }>
            ).map((f) => {
              const active = ratingFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRatingFilter(f.id)}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {books.length >= 4 && (
            <label className="relative block sm:w-64">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar livro ou autor..."
                className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm min-h-[40px]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
          )}
        </div>
      )}

      {books.length === 0 ? (
        <div
          className="rounded-2xl border p-8 sm:p-10 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <CuteGhostIcon variant="reading" className="w-12 h-12 mx-auto" />
          <p className="text-base font-medium">Sua estante ainda está vazia.</p>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Sem metas pesadas — registre os livros que você concluir e dê sua nota de 1 a 5 estrelas no seu tempo.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="mt-2 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            Adicionar primeiro livro
          </button>
        </div>
      ) : filteredBooks.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-sm font-medium">Nenhum livro encontrado com esse filtro.</p>
          <button
            type="button"
            onClick={() => {
              setRatingFilter('all');
              setSearchQuery('');
            }}
            className="text-xs font-medium underline"
            style={{ color: 'var(--accent-text)' }}
          >
            Mostrar todos os livros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              onUpdateRating={updateBookRating}
              onUpdateNotes={updateBookNotes}
              onDelete={deleteBook}
            />
          ))}
        </div>
      )}
    </div>
  );
};
