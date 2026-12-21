import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { Node, mergeAttributes } from '@tiptap/core'; // eslint-disable-line no-unused-vars
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Youtube from '@tiptap/extension-youtube';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { MediaPicker, Modal } from './ui';

// Small SVG text-alignment icons (lines of different lengths).
const LINES = { left: [[3, 21], [3, 15], [3, 21], [3, 12]], center: [[3, 21], [6, 18], [3, 21], [8, 16]], right: [[3, 21], [9, 21], [3, 21], [12, 21]], justify: [[3, 21], [3, 21], [3, 21], [3, 21]] };
function AlignIcon({ k }) {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{LINES[k].map(([x1, x2], i) => <line key={i} x1={x1} x2={x2} y1={5 + i * 4.7} y2={5 + i * 4.7} />)}</svg>;
}

// <figure><img><figcaption> block so photos can carry captions (the sanitiser allows figure/figcaption).
// Each image also stores its position (align: left | center | right) and its size (width: 10-100 % of the column).
const ALIGNS = ['left', 'center', 'right', 'mid']; // mid = image in the middle, paragraph above on its left, paragraph below on its right
const clampW = (w) => Math.max(10, Math.min(100, Math.round(Number(w) / 5) * 5 || 100));
const Figure = Node.create({
  name: 'figure', group: 'block', atom: true, draggable: true, selectable: true,
  addAttributes() {
    return {
      src: { default: null }, alt: { default: '' }, caption: { default: '' },
      align: { default: 'center' }, width: { default: 100 },
    };
  },
  parseHTML() {
    return [{
      tag: 'figure', getAttrs: (el) => {
        const img = el.querySelector('img'); if (!img) return false; const fc = el.querySelector('figcaption');
        const cls = el.getAttribute('class') || ''; const m = cls.match(/\bfig-(left|center|right|mid)\b/);
        const w = (el.style && el.style.width) || '';
        return { src: img.getAttribute('src'), alt: img.getAttribute('alt') || '', caption: fc ? fc.textContent : '', align: m ? m[1] : 'center', width: m && m[1] !== 'center' && /%$/.test(w) ? clampW(parseFloat(w)) : 100 };
      },
    }];
  },
  renderHTML({ node }) {
    const { align, width } = node.attrs; const w = (align === 'left' || align === 'right') ? clampW(width) : 100; // centre/mid: no width style
    const attrs = { class: `fig-${ALIGNS.includes(align) ? align : 'center'}` };
    if (w < 100) attrs.style = `width: ${w}%`;
    return ['figure', attrs, ['img', { src: node.attrs.src, alt: node.attrs.alt || '' }], ...(node.attrs.caption ? [['figcaption', {}, node.attrs.caption]] : [])];
  },
  addNodeView() { return ReactNodeViewRenderer(FigureView); },
});

// Editor view of an image: drag it to move it between paragraphs, use the mini toolbar to place it
// left / centre / right, and drag the corner handle to resize it.
function FigureView({ node, updateAttributes, deleteNode, selected, editor }) {
  const { src, alt, caption, align } = node.attrs; const side = align === 'left' || align === 'right';
  const width = side ? clampW(node.attrs.width) : 100;
  const [live, setLive] = useState(null); const figRef = useRef(null);
  const w = live ?? width;
  const startResize = (e) => {
    e.preventDefault(); e.stopPropagation();
    const fig = figRef.current; const col = fig && fig.closest('.ProseMirror'); if (!col) return;
    const colW = col.clientWidth - 32; const startX = e.clientX; const startPx = fig.getBoundingClientRect().width;
    const dir = align === 'right' ? -1 : 1; const factor = 1;
    let cur = width;
    const move = (ev) => { cur = Math.min(80, clampW(((startPx + dir * factor * (ev.clientX - startX)) / colW) * 100)); setLive(cur); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setLive(null); updateAttributes({ width: cur }); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  const tb = (label, title, on, fn) => <button key={title} type="button" className={on ? 'on' : ''} title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={fn}>{label}</button>;
  return (
    <NodeViewWrapper as="figure" ref={figRef} className={`rte-fig fig-${align}${selected ? ' is-sel' : ''}`} style={{ width: `${w}%` }} data-drag-handle="" draggable="true">
      {selected && editor.isEditable && (
        <div className="fig-tools" contentEditable={false}>
          <span className="fig-grip" title="Drag the image to move it">✥</span>
          {tb('⇤', 'Place left (text wraps on the right)', align === 'left', () => updateAttributes({ align: 'left', width: width === 100 ? 50 : width }))}
          {tb('↔', 'Centre – full width', align === 'center', () => updateAttributes({ align: 'center', width: 100 }))}
          {tb('⇥', 'Place right (text wraps on the left)', align === 'right', () => updateAttributes({ align: 'right', width: width === 100 ? 50 : width }))}
          {tb('⇹', 'Middle – text on both sides (paragraph above goes left, paragraph below goes right)', align === 'mid', () => updateAttributes({ align: 'mid', width: 100 }))}
          <span className="fig-sep" />
          {side && <>{[25, 33, 50, 66].map((p) => tb(`${p}%`, `Width ${p}% (text fills the rest)`, width === p, () => updateAttributes({ width: p })))}<span className="fig-sep" /></>}
          {tb('🗑', 'Remove image', false, () => deleteNode())}
        </div>
      )}
      <img src={src} alt={alt || ''} draggable={false} />
      {caption && <figcaption>{caption}</figcaption>}
      {selected && side && editor.isEditable && <span className="fig-resize" contentEditable={false} title="Drag to resize" onPointerDown={startResize} />}
      {live !== null && <span className="fig-size" contentEditable={false}>{live}%</span>}
    </NodeViewWrapper>
  );
}

const Btn = ({ on, onClick, children, title, disabled }) => <button type="button" className={on ? 'on' : ''} onClick={onClick} title={title} aria-label={title} disabled={disabled}>{children}</button>;

export default function RichEditor({ value, onChange, placeholder }) {
  const [src, setSrc] = useState(false); const [html, setHtml] = useState(value || '');
  const [pick, setPick] = useState(false); const [figDlg, setFigDlg] = useState(null); const [ytDlg, setYtDlg] = useState(null); const [linkDlg, setLinkDlg] = useState(null);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow' } } }),
      Image.configure({ inline: false }), Figure, TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
    ],
    content: value || '',
    editorProps: { attributes: { 'aria-label': placeholder || 'Blog content', lang: 'kn' } },
    onUpdate: ({ editor: e }) => { const h = e.getHTML(); setHtml(h); onChange(h === '<p></p>' ? '' : h); },
  });
  // external value changes (switching language tab / loading data)
  useEffect(() => {
    if (!editor || editor.isDestroyed || value === undefined) return;
    if (value !== editor.getHTML() && !(value === '' && editor.isEmpty)) { editor.commands.setContent(value || '', { emitUpdate: false }); setHtml(value || ''); }
  }, [value, editor]);
  if (!editor) return null;
  const c = () => editor.chain().focus();
  const figActive = editor.isActive('figure');
  const insertFigure = (m, caption) => c().insertContent([{ type: 'figure', attrs: { src: m.url, alt: m.alt_text || '', caption: caption ?? m.caption ?? '' } }, { type: 'paragraph' }]).run();
  return (
    <div className="rte">
      <div className="bar">
        <Btn title="Heading 2" on={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}>H2</Btn>
        <Btn title="Heading 3" on={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}>H3</Btn>
        <Btn title="Paragraph" on={editor.isActive('paragraph')} onClick={() => c().setParagraph().run()}>¶</Btn><span className="sep" />
        <Btn title="Bold" on={editor.isActive('bold')} onClick={() => c().toggleBold().run()}><b>B</b></Btn>
        <Btn title="Italic" on={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}><i>I</i></Btn>
        <Btn title="Underline" on={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()}><u>U</u></Btn>
        <Btn title="Strike" on={editor.isActive('strike')} onClick={() => c().toggleStrike().run()}><s>S</s></Btn><span className="sep" />
        <Btn title="Bulleted list" on={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}>• List</Btn>
        <Btn title="Numbered list" on={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}>1. List</Btn>
        <Btn title="Quote" on={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}>❝</Btn><span className="sep" />
        <Btn title="Align left" on={editor.isActive({ textAlign: 'left' })} onClick={() => c().setTextAlign('left').run()}><AlignIcon k="left" /></Btn>
        <Btn title="Align center" on={editor.isActive({ textAlign: 'center' })} onClick={() => c().setTextAlign('center').run()}><AlignIcon k="center" /></Btn>
        <Btn title="Align right" on={editor.isActive({ textAlign: 'right' })} onClick={() => c().setTextAlign('right').run()}><AlignIcon k="right" /></Btn>
        <Btn title="Justify (selected paragraphs)" on={editor.isActive({ textAlign: 'justify' })} onClick={() => c().setTextAlign('justify').run()}><AlignIcon k="justify" /></Btn>
        <Btn title="Justify the whole article" onClick={() => { const e = editor; e.chain().focus().selectAll().setTextAlign('justify').setTextSelection(e.state.selection.to).run(); }}>☰ All</Btn><span className="sep" />
        <Btn title="Link" on={editor.isActive('link')} onClick={() => setLinkDlg(editor.getAttributes('link').href || 'https://')}>🔗</Btn>
        <Btn title="Remove link" disabled={!editor.isActive('link')} onClick={() => c().unsetLink().run()}>⛓‍💥</Btn>
        <Btn title="Insert image from library" onClick={() => setPick(true)}>🖼 Image</Btn>
        {figActive && <Btn title="Edit image caption" onClick={() => setFigDlg({ edit: true, ...editor.getAttributes('figure') })}>✎ Caption</Btn>}
        <Btn title="Embed YouTube video" onClick={() => setYtDlg('')}>▶ Video</Btn>
        <Btn title="Insert table" onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>▦ Table</Btn>
        {editor.isActive('table') && <><Btn title="Add row" onClick={() => c().addRowAfter().run()}>+Row</Btn><Btn title="Add column" onClick={() => c().addColumnAfter().run()}>+Col</Btn><Btn title="Delete table" onClick={() => c().deleteTable().run()}>✕Tbl</Btn></>}
        <span className="sep" />
        <Btn title="Undo" onClick={() => c().undo().run()}>↶</Btn><Btn title="Redo" onClick={() => c().redo().run()}>↷</Btn>
        <Btn title="Edit HTML source" on={src} onClick={() => { if (src) editor.commands.setContent(html, true); setSrc(!src); }}>{'</>'}</Btn>
      </div>
      {src ? <textarea className="src" value={html} spellCheck={false} onChange={(e) => { setHtml(e.target.value); onChange(e.target.value); }} aria-label="HTML source" /> : <EditorContent editor={editor} />}
      {pick && <MediaPicker type="image" onClose={() => setPick(false)} onSelect={(m) => { setPick(false); setFigDlg({ media: m, caption: m.caption || '' }); }} />}
      {figDlg && <CaptionDlg dlg={figDlg} onClose={() => setFigDlg(null)} onSave={(caption, alt) => { if (figDlg.edit) c().updateAttributes('figure', { caption, alt }).run(); else insertFigure({ ...figDlg.media, alt_text: alt || figDlg.media.alt_text }, caption); setFigDlg(null); }} />}
      {ytDlg !== null && <Modal title="Embed YouTube video" onClose={() => setYtDlg(null)} footer={<button className="btn btn-primary" onClick={() => { if (ytDlg) c().setYoutubeVideo({ src: ytDlg }).createParagraphNear().run(); setYtDlg(null); }}>Insert</button>}><input className="form-control" autoFocus placeholder="https://www.youtube.com/watch?v=…" value={ytDlg} onChange={(e) => setYtDlg(e.target.value)} /></Modal>}
      {linkDlg !== null && <Modal title="Insert link" onClose={() => setLinkDlg(null)} footer={<button className="btn btn-primary" onClick={() => { if (/^(https?:|mailto:|tel:)/i.test(linkDlg)) c().extendMarkRange('link').setLink({ href: linkDlg, target: '_blank' }).run(); setLinkDlg(null); }}>Apply</button>}><input className="form-control" autoFocus value={linkDlg} onChange={(e) => setLinkDlg(e.target.value)} /><div className="form-text">Only http(s), mailto and tel links are allowed.</div></Modal>}
    </div>
  );
}

function CaptionDlg({ dlg, onClose, onSave }) {
  const [cap, setCap] = useState(dlg.caption || ''); const [alt, setAlt] = useState(dlg.alt || (dlg.media && dlg.media.alt_text) || '');
  return (
    <Modal title="Image caption & alt text" onClose={onClose} footer={<button className="btn btn-primary" onClick={() => onSave(cap, alt)}>{dlg.edit ? 'Save' : 'Insert image'}</button>}>
      <label className="form-label fw-semibold">Caption (shown below the image)</label><input className="form-control mb-3 kn-input" value={cap} onChange={(e) => setCap(e.target.value)} />
      <label className="form-label fw-semibold">Alt text (for accessibility / SEO)</label><input className="form-control kn-input" value={alt} onChange={(e) => setAlt(e.target.value)} />
    </Modal>
  );
}
