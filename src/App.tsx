import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { EvidenceCard } from './components/EvidenceCard';
import { SessionNotice } from './components/SessionNotice';
import { StickyNote } from './components/StickyNote';
import { StringCanvas } from './components/StringCanvas';
import { Toolbar } from './components/Toolbar';
import {
  NOTE_COLORS,
  STRING_COLORS,
  type ActiveString,
  type BoardItem,
  type NoteItem,
  type PhotoItem,
  type Point,
  type StringLink,
  type Viewport,
} from './types/board';
import { clamp, screenToWorld } from './utils/coordinates';

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.2;
const MAX_PHOTO_SIZE = 220;
const CARD_PADDING_X = 24;
const CARD_CHROME_Y = 64;
const DEFAULT_NOTE_WIDTH = 200;
const DEFAULT_NOTE_HEIGHT = 190;
const DEFAULT_NOTE_FONT_SIZE = 14;
const MIN_NOTE_FONT_SIZE = 10;
const MAX_NOTE_FONT_SIZE = 42;
const BASE_CORK_WIDTH = Math.round(1671 * 0.45);
const BASE_CORK_HEIGHT = Math.round(941 * 0.45);

function getImageDimensions(
  url: string
): Promise<{ width: number; height: number; aspectRatio: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth || MAX_PHOTO_SIZE;
      const nh = img.naturalHeight || MAX_PHOTO_SIZE;
      const aspectRatio = nw / nh;
      const scale = MAX_PHOTO_SIZE / Math.max(nw, nh);
      resolve({
        width: Math.round(nw * scale) + CARD_PADDING_X,
        height: Math.round(nh * scale) + CARD_CHROME_Y,
        aspectRatio,
      });
    };
    img.onerror = () => {
      resolve({
        width: MAX_PHOTO_SIZE + CARD_PADDING_X,
        height: MAX_PHOTO_SIZE + CARD_CHROME_Y,
        aspectRatio: 1,
      });
    };
    img.src = url;
  });
}

function randomTilt(): number {
  return Number(((Math.random() - 0.5) * 9).toFixed(2));
}

function createId(): string {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const [items, setItems] = useState<BoardItem[]>([]);
  const [links, setLinks] = useState<StringLink[]>([]);
  const [activeString, setActiveString] = useState<ActiveString | null>(null);
  const [isScissorMode, setIsScissorMode] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>(
    STRING_COLORS[0].value
  );
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [isDragOver, setIsDragOver] = useState(false);
  const [noticePhase, setNoticePhase] = useState<
    'idle' | 'visible' | 'fading' | 'dismissed'
  >('idle');

  const boardRef = useRef<HTMLDivElement | null>(null);
  const nextZRef = useRef(1);
  const noteColorIdxRef = useRef(0);
  const hasTriggeredNoticeRef = useRef(false);
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origVx: number;
    origVy: number;
  } | null>(null);

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        if (item.kind === 'photo') {
          URL.revokeObjectURL(item.imageUrl);
        }
      }
    };
  }, []);

  const hasPhoto = useMemo(
    () => items.some((item) => item.kind === 'photo'),
    [items]
  );

  useEffect(() => {
    if (!hasPhoto || hasTriggeredNoticeRef.current) return;
    const timer = window.setTimeout(() => {
      hasTriggeredNoticeRef.current = true;
      setNoticePhase('visible');
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [hasPhoto]);

  const handleDismissNotice = useCallback(() => {
    setNoticePhase('fading');
    window.setTimeout(() => {
      setNoticePhase('dismissed');
    }, 300);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveString(null);
        setIsScissorMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const addImageFiles = useCallback(
    async (files: FileList | File[], dropScreenPoint?: Point) => {
      const imageFiles = Array.from(files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imageFiles.length === 0) return;

      const rect = boardRef.current?.getBoundingClientRect();
      const baseScreen: Point = dropScreenPoint ?? {
        x: (rect?.width ?? window.innerWidth) / 2,
        y: (rect?.height ?? window.innerHeight) / 2,
      };
      const baseWorld = screenToWorld(baseScreen, viewport);

      const newItems: PhotoItem[] = await Promise.all(
        imageFiles.map(async (file, idx) => {
          const offset = idx * 28;
          const imageUrl = URL.createObjectURL(file);
          const { width, height, aspectRatio } =
            await getImageDimensions(imageUrl);
          const cleanName = file.name
            ? file.name.replace(/\.[^/.]+$/, '')
            : `Evidence #${itemsRef.current.length + idx + 1}`;
          return {
            kind: 'photo',
            id: createId(),
            imageUrl,
            title: cleanName,
            x: baseWorld.x - width / 2 + offset,
            y: baseWorld.y - height / 2 + offset,
            width,
            height,
            aspectRatio,
            rotation: randomTilt(),
            zIndex: nextZRef.current++,
          };
        })
      );

      setItems((prev) => [...prev, ...newItems]);
    },
    [viewport]
  );

  const handleAddNote = useCallback(() => {
    const rect = boardRef.current?.getBoundingClientRect();
    const centerScreen: Point = {
      x: (rect?.width ?? window.innerWidth) / 2,
      y: (rect?.height ?? window.innerHeight) / 2,
    };
    const centerWorld = screenToWorld(centerScreen, viewport);
    const color = NOTE_COLORS[noteColorIdxRef.current % NOTE_COLORS.length];
    noteColorIdxRef.current += 1;

    const note: NoteItem = {
      kind: 'note',
      id: createId(),
      text: '',
      color,
      fontSize: DEFAULT_NOTE_FONT_SIZE,
      x: centerWorld.x - DEFAULT_NOTE_WIDTH / 2 + (Math.random() - 0.5) * 40,
      y: centerWorld.y - DEFAULT_NOTE_HEIGHT / 2 + (Math.random() - 0.5) * 40,
      width: DEFAULT_NOTE_WIDTH,
      height: DEFAULT_NOTE_HEIGHT,
      rotation: randomTilt(),
      zIndex: nextZRef.current++,
    };

    setItems((prev) => [...prev, note]);
  }, [viewport]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      const imageFiles: File[] = [];
      for (const item of clipboardItems) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        addImageFiles(imageFiles);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addImageFiles]);

  const handleMoveItem = useCallback((id: string, x: number, y: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, x, y } : item))
    );
  }, []);

  const handleResizeItem = useCallback(
    (id: string, nextWidth: number, nextHeight: number) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (item.kind === 'photo') {
            const width = clamp(Math.round(nextWidth), 130, 560);
            const photoHeight = Math.round(
              (width - CARD_PADDING_X) / item.aspectRatio
            );
            return {
              ...item,
              width,
              height: photoHeight + CARD_CHROME_Y,
            };
          }
          const nextW = clamp(Math.round(nextWidth), 150, 520);
          const nextH = clamp(Math.round(nextHeight), 130, 520);
          const areaScale = Math.sqrt(
            (nextW * nextH) / (item.width * item.height)
          );
          return {
            ...item,
            width: nextW,
            height: nextH,
            fontSize: clamp(
              item.fontSize * areaScale,
              MIN_NOTE_FONT_SIZE,
              MAX_NOTE_FONT_SIZE
            ),
          };
        })
      );
    },
    []
  );

  const handleFocusItem = useCallback((id: string) => {
    const z = nextZRef.current++;
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, zIndex: z } : item))
    );
  }, []);

  const handleDeleteItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.kind === 'photo') URL.revokeObjectURL(target.imageUrl);
      return prev.filter((i) => i.id !== id);
    });
    setLinks((prev) =>
      prev.filter((link) => link.fromId !== id && link.toId !== id)
    );
    setActiveString((prev) => (prev?.fromId === id ? null : prev));
  }, []);

  const handleTitleChange = useCallback((id: string, title: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id && item.kind === 'photo' ? { ...item, title } : item
      )
    );
  }, []);

  const handleTextChange = useCallback((id: string, text: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id && item.kind === 'note' ? { ...item, text } : item
      )
    );
  }, []);

  const handleNoteFontSizeChange = useCallback(
    (id: string, fontSize: number) => {
      const clamped = clamp(
        Math.round(fontSize),
        MIN_NOTE_FONT_SIZE,
        MAX_NOTE_FONT_SIZE
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === id && item.kind === 'note'
            ? { ...item, fontSize: clamped }
            : item
        )
      );
    },
    []
  );

  const handleTackClick = useCallback(
    (id: string) => {
      setActiveString((prev) => {
        if (!prev) {
          const item = itemsRef.current.find((i) => i.id === id);
          const startWorld = item
            ? { x: item.x + item.width / 2, y: item.y + 14 }
            : { x: 0, y: 0 };
          return {
            fromId: id,
            cursorWorld: startWorld,
            color: selectedColor,
          };
        }

        if (prev.fromId === id) {
          return null;
        }

        setLinks((currLinks) => {
          const exists = currLinks.some(
            (l) =>
              (l.fromId === prev.fromId && l.toId === id) ||
              (l.fromId === id && l.toId === prev.fromId)
          );
          if (exists) return currLinks;
          return [
            ...currLinks,
            {
              id: createId(),
              fromId: prev.fromId,
              toId: id,
              color: prev.color,
            },
          ];
        });

        return null;
      });
    },
    [selectedColor]
  );

  const handleBoardPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isScissorMode) return;
    if (e.button !== 0 && e.button !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origVx: viewport.x,
      origVy: viewport.y,
    };
  };

  const handleBoardPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (rect && activeString) {
      const cursorWorld = screenToWorld(
        { x: e.clientX - rect.left, y: e.clientY - rect.top },
        viewport
      );
      setActiveString((prev) => (prev ? { ...prev, cursorWorld } : null));
    }

    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      setViewport((prev) => ({
        ...prev,
        x: pan.origVx + dx,
        y: pan.origVy + dy,
      }));
    }
  };

  const handleBoardPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      panRef.current = null;
    }
  };

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const onWheel = (e: globalThis.WheelEvent) => {
      const textarea = (e.target as HTMLElement | null)?.closest(
        'textarea.sticky-note__textarea'
      ) as HTMLTextAreaElement | null;
      if (textarea && textarea.scrollHeight > textarea.clientHeight) {
        if (e.ctrlKey) {
          e.preventDefault();
        }
        return;
      }

      e.preventDefault();
      const rect = board.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const sensitivity = e.ctrlKey ? 0.01 : 0.0015;
      const factor = Math.exp(-e.deltaY * sensitivity);

      setViewport((prev) => {
        const nextZoom = clamp(prev.zoom * factor, MIN_ZOOM, MAX_ZOOM);
        const scale = nextZoom / prev.zoom;
        return {
          zoom: nextZoom,
          x: mouseX - (mouseX - prev.x) * scale,
          y: mouseY - (mouseY - prev.y) * scale,
        };
      });
    };

    board.addEventListener('wheel', onWheel, { passive: false });
    return () => board.removeEventListener('wheel', onWheel);
  }, []);

  const zoomAtCenter = useCallback((factor: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    const cx = (rect?.width ?? window.innerWidth) / 2;
    const cy = (rect?.height ?? window.innerHeight) / 2;

    setViewport((prev) => {
      const nextZoom = clamp(prev.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const scale = nextZoom / prev.zoom;
      return {
        zoom: nextZoom,
        x: cx - (cx - prev.x) * scale,
        y: cy - (cy - prev.y) * scale,
      };
    });
  }, []);

  const handleContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    if (activeString || isScissorMode) {
      e.preventDefault();
      setActiveString(null);
      setIsScissorMode(false);
    }
  };

  const handleSnipLink = useCallback((linkId: string) => {
    setLinks((prev) => {
      const next = prev.filter((link) => link.id !== linkId);
      if (next.length === 0) {
        setIsScissorMode(false);
      }
      return next;
    });
  }, []);

  const handleToggleScissorMode = useCallback(() => {
    setIsScissorMode((prev) => {
      const next = !prev;
      if (next) setActiveString(null);
      return next;
    });
  }, []);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const rect = boardRef.current?.getBoundingClientRect();
    if (e.dataTransfer.files.length > 0 && rect) {
      addImageFiles(e.dataTransfer.files, {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    for (const link of links) {
      set.add(link.fromId);
      set.add(link.toId);
    }
    return set;
  }, [links]);

  const handleClearBoard = useCallback(() => {
    for (const item of itemsRef.current) {
      if (item.kind === 'photo') {
        URL.revokeObjectURL(item.imageUrl);
      }
    }
    setItems([]);
    setLinks([]);
    setActiveString(null);
    setIsScissorMode(false);
  }, []);

  return (
    <main
      ref={boardRef}
      className={`corkboard ${isDragOver ? 'corkboard--dragover' : ''} ${
        activeString ? 'corkboard--stringing' : ''
      }`}
      style={{
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        backgroundSize: `${BASE_CORK_WIDTH * viewport.zoom}px ${BASE_CORK_HEIGHT * viewport.zoom}px`,
      }}
      onPointerDown={handleBoardPointerDown}
      onPointerMove={handleBoardPointerMove}
      onPointerUp={handleBoardPointerUp}
      onPointerCancel={handleBoardPointerUp}
      onContextMenu={handleContextMenu}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      <Toolbar
        zoom={viewport.zoom}
        selectedColor={selectedColor}
        hasStrings={links.length > 0}
        hasItems={items.length > 0}
        isStringActive={Boolean(activeString)}
        isScissorMode={isScissorMode}
        onUploadFiles={(files) => addImageFiles(files)}
        onAddNote={handleAddNote}
        onSelectColor={(color) => {
          setSelectedColor(color);
          setActiveString((prev) => (prev ? { ...prev, color } : null));
        }}
        onZoomIn={() => zoomAtCenter(1.18)}
        onZoomOut={() => zoomAtCenter(0.84)}
        onResetView={() => setViewport({ x: 0, y: 0, zoom: 1 })}
        onToggleScissorMode={handleToggleScissorMode}
        onClearBoard={handleClearBoard}
      />

      <div
        className="board-world"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
        }}
      >
        {items.map((item) =>
          item.kind === 'photo' ? (
            <EvidenceCard
              key={item.id}
              item={item}
              zoom={viewport.zoom}
              isActiveTack={activeString?.fromId === item.id}
              isConnected={connectedIds.has(item.id)}
              onMove={handleMoveItem}
              onResize={handleResizeItem}
              onFocus={handleFocusItem}
              onDelete={handleDeleteItem}
              onTackClick={handleTackClick}
              onTitleChange={handleTitleChange}
            />
          ) : (
            <StickyNote
              key={item.id}
              item={item}
              zoom={viewport.zoom}
              isActiveTack={activeString?.fromId === item.id}
              isConnected={connectedIds.has(item.id)}
              onMove={handleMoveItem}
              onResize={handleResizeItem}
              onFocus={handleFocusItem}
              onDelete={handleDeleteItem}
              onTackClick={handleTackClick}
              onTextChange={handleTextChange}
              onFontSizeChange={handleNoteFontSizeChange}
            />
          )
        )}
      </div>

      <StringCanvas
        items={items}
        links={links}
        activeString={activeString}
        viewport={viewport}
        isScissorMode={isScissorMode}
        onSnipLink={handleSnipLink}
        onExitScissorMode={() => setIsScissorMode(false)}
      />

      {(noticePhase === 'visible' || noticePhase === 'fading') && (
        <SessionNotice
          isFadingOut={noticePhase === 'fading'}
          offsetAboveStatus={Boolean(activeString) || isScissorMode}
          onDismiss={handleDismissNotice}
        />
      )}

      <a
        href="https://github.com/ejrad/StringTheories"
        target="_blank"
        rel="noopener noreferrer"
        className="watermark watermark--left"
        onPointerDown={(e) => e.stopPropagation()}
      >
        GitHub
      </a>

      <a
        href="https://ejrad.github.io/resume"
        target="_blank"
        rel="noopener noreferrer"
        className="watermark watermark--right"
        onPointerDown={(e) => e.stopPropagation()}
      >
        Ernest Raday
      </a>

      {items.length === 0 && (
        <div className="empty-board-hint" aria-hidden="true">
          <div className="empty-board-hint__box">
            <p className="empty-board-hint__title">Corkboard is empty</p>
            <p className="empty-board-hint__sub">
              Drop or paste (Ctrl+V) evidence photos, click{' '}
              <strong>Pin Photo</strong>, or <strong>Add Note</strong>, then
              click any thumbtack to pull a string.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
