import {
  Bold,
  Eraser,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  Underline,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { sanitizeRichTextHtml, sanitizeStyleAttribute, stripHtmlTags } from '../lib/sanitizeHtml';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const FONT_SIZE_PRESETS = [
  { labelBn: 'ছোট (12px)', labelEn: 'Small (12px)', px: 12 },
  { labelBn: 'স্বাভাবিক (14px)', labelEn: 'Normal (14px)', px: 14 },
  { labelBn: 'মাঝারি (18px)', labelEn: 'Medium (18px)', px: 18 },
  { labelBn: 'বড় (22px)', labelEn: 'Large (22px)', px: 22 },
  { labelBn: 'অতিরিক্ত বড় (28px)', labelEn: 'XL (28px)', px: 28 },
];

export function RichTextEditor({
  value,
  onChange,
  placeholder,
}: RichTextEditorProps) {
  const { tr } = usePreferences();
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [fontSizePx, setFontSizePx] = useState<number>(14);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
  });

  // Sync external reset (e.g. when form clears after publish)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (!value && el.innerHTML !== '') {
      el.innerHTML = '';
    } else if (value && el.innerHTML !== value && document.activeElement !== el) {
      el.innerHTML = sanitizeRichTextHtml(value);
    }
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !editorRef.current) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (!sel || !savedRangeRef.current) return;
    sel.removeAllRanges();
    sel.addRange(savedRangeRef.current);
  };

  const syncToolbarState = () => {
    saveSelection();
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      });
      const sel = window.getSelection();
      if (sel && sel.anchorNode && editorRef.current?.contains(sel.anchorNode)) {
        const targetEl =
          sel.anchorNode.nodeType === Node.ELEMENT_NODE
            ? (sel.anchorNode as HTMLElement)
            : sel.anchorNode.parentElement;
        if (targetEl) {
          const computedPx = parseInt(window.getComputedStyle(targetEl).fontSize, 10);
          if (!Number.isNaN(computedPx) && computedPx >= 10 && computedPx <= 36) {
            setFontSizePx(computedPx);
          }
        }
      }
    } catch {
      // ignore queryCommandState failures on detached ranges
    }
  };

  const emitCleanedHtml = () => {
    const el = editorRef.current;
    if (!el) return;
    const plain = stripHtmlTags(el.innerHTML);
    if (!plain) {
      onChange('');
      return;
    }
    onChange(sanitizeRichTextHtml(el.innerHTML));
  };

  const runCommand = (cmd: string) => {
    editorRef.current?.focus();
    restoreSelection();
    document.execCommand(cmd, false);
    syncToolbarState();
    emitCleanedHtml();
  };

  const applyFontSize = (px: number) => {
    const clamped = Math.max(12, Math.min(32, Math.round(px)));
    setFontSizePx(clamped);

    const el = editorRef.current;
    if (!el) return;
    el.focus();
    restoreSelection();

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);

    if (range.collapsed) {
      // Insert a styled span at caret so newly typed text gets the chosen size
      const span = document.createElement('span');
      span.style.fontSize = `${clamped}px`;
      span.appendChild(document.createTextNode('\u200B'));
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild!, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
    } else {
      document.execCommand('fontSize', false, '7');
      const fonts = el.querySelectorAll('font[size="7"]');
      fonts.forEach((fontNode) => {
        const span = document.createElement('span');
        span.style.fontSize = `${clamped}px`;
        while (fontNode.firstChild) {
          span.appendChild(fontNode.firstChild);
        }
        fontNode.parentNode?.replaceChild(span, fontNode);
      });
      saveSelection();
    }

    emitCleanedHtml();
  };

  const isEmpty = !stripHtmlTags(value);

  return (
    <div className="border border-zinc-200 rounded-xl overflow-hidden bg-white focus-within:border-[#4F46E5] transition-colors">
      {/* Formatting Toolbar */}
      <div className="px-2.5 py-2 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('bold')}
          title={tr('বোল্ড (Bold)', 'Bold')}
          className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
            activeFormats.bold
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
          }`}
        >
          <Bold className="w-3.5 h-3.5" />
          <span>{tr('বোল্ড', 'Bold')}</span>
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('italic')}
          title={tr('ইটালিক (Italic)', 'Italic')}
          className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            activeFormats.italic
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
          }`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('underline')}
          title={tr('আন্ডারলাইন (Underline)', 'Underline')}
          className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            activeFormats.underline
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
          }`}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <span className="h-5 w-px bg-zinc-200 mx-0.5" aria-hidden="true" />

        {/* Font Size Stepper + Selector */}
        <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFontSize(fontSizePx - 2)}
            title={tr('ফন্ট সাইজ ছোট করুন', 'Decrease font size')}
            className="h-8 w-7 inline-flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <select
            aria-label={tr('ফন্ট সাইজ', 'Font Size')}
            value={
              FONT_SIZE_PRESETS.some((p) => p.px === fontSizePx)
                ? fontSizePx
                : 'custom'
            }
            onChange={(e) => {
              const chosen = Number(e.target.value);
              if (!Number.isNaN(chosen)) {
                applyFontSize(chosen);
              }
            }}
            className="h-8 px-2 text-xs font-medium text-zinc-800 bg-white border-x border-zinc-200 focus:outline-none cursor-pointer"
          >
            {FONT_SIZE_PRESETS.map((p) => (
              <option key={p.px} value={p.px}>
                {tr(p.labelBn, p.labelEn)}
              </option>
            ))}
            {!FONT_SIZE_PRESETS.some((p) => p.px === fontSizePx) && (
              <option value="custom">{fontSizePx}px</option>
            )}
          </select>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFontSize(fontSizePx + 2)}
            title={tr('ফন্ট সাইজ বড় করুন', 'Increase font size')}
            className="h-8 w-7 inline-flex items-center justify-center text-zinc-600 hover:bg-zinc-100 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <span className="h-5 w-px bg-zinc-200 mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('insertUnorderedList')}
          title={tr('বুলেট লিস্ট', 'Bullet List')}
          className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            activeFormats.ul
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
          }`}
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('insertOrderedList')}
          title={tr('নাম্বার লিস্ট', 'Numbered List')}
          className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            activeFormats.ol
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand('removeFormat')}
          title={tr('ফরম্যাটিং রিসেট করুন', 'Clear formatting')}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg border bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-100 cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Editable Content Area */}
      <div className="relative">
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute top-3 left-3.5 right-3.5 text-sm text-zinc-400 dark:text-zinc-500 select-none">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={() => {
            saveSelection();
            emitCleanedHtml();
          }}
          onKeyUp={syncToolbarState}
          onMouseUp={syncToolbarState}
          onBlur={() => {
            saveSelection();
            emitCleanedHtml();
          }}
          className="min-h-[140px] max-h-[340px] overflow-y-auto px-3.5 py-3 text-sm text-zinc-900 dark:bg-[#111115] dark:text-zinc-100 leading-relaxed focus:outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
        />
      </div>
    </div>
  );
}

function parseInlineStyle(styleStr: string): React.CSSProperties {
  const safe = sanitizeStyleAttribute(styleStr);
  const style: React.CSSProperties = {};
  for (const part of safe.split(';')) {
    const idx = part.indexOf(':');
    if (idx === -1) continue;
    const prop = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (prop === 'font-size') style.fontSize = val;
    if (prop === 'font-weight') style.fontWeight = val;
    if (prop === 'font-style') style.fontStyle = val;
    if (prop === 'text-decoration') style.textDecoration = val;
  }
  return style;
}

function domNodeToReact(node: ChildNode, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u200B/g, '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    domNodeToReact(child, `${key}-${idx}`)
  );
  const styleAttr = el.getAttribute('style');
  const style = styleAttr ? parseInlineStyle(styleAttr) : undefined;

  switch (tag) {
    case 'b':
    case 'strong':
      return (
        <strong key={key} className="font-bold" style={style}>
          {children}
        </strong>
      );
    case 'i':
    case 'em':
      return (
        <em key={key} className="italic" style={style}>
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline" style={style}>
          {children}
        </u>
      );
    case 'ul':
      return (
        <ul key={key} className="list-disc pl-5 space-y-1">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className="list-decimal pl-5 space-y-1">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} style={style}>
          {children}
        </li>
      );
    case 'br':
      return <br key={key} />;
    case 'h2':
      return (
        <h2 key={key} className="font-bold text-lg" style={style}>
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} className="font-bold text-base" style={style}>
          {children}
        </h3>
      );
    case 'p':
    case 'div':
      return (
        <div key={key} style={style}>
          {children}
        </div>
      );
    case 'span':
      return (
        <span key={key} style={style}>
          {children}
        </span>
      );
    default:
      return <React.Fragment key={key}>{children}</React.Fragment>;
  }
}

export function RichTextContent({
  html,
  className = '',
}: {
  html: string;
  className?: string;
}) {
  const nodes = useMemo(() => {
    const clean = sanitizeRichTextHtml(html);
    if (!clean) return null;
    // Plain text fallback (no HTML tags)
    if (!/[<>]/.test(clean)) {
      return clean.split('\n').map((line, idx) => (
        <p key={`plain-${idx}`}>{line}</p>
      ));
    }
    if (typeof DOMParser === 'undefined') {
      return stripHtmlTags(clean);
    }
    const parsed = new DOMParser().parseFromString(clean, 'text/html');
    return Array.from(parsed.body.childNodes).map((node, idx) =>
      domNodeToReact(node, `rt-${idx}`)
    );
  }, [html]);

  return (
    <div
      className={`[&_strong]:text-zinc-900 dark:[&_strong]:text-zinc-100 ${className}`}
    >
      {nodes}
    </div>
  );
}
