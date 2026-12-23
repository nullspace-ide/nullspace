import React, { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import { useIdeStore, basename } from '../../store/ideStore';
import type { DiagnosticItem, EditorTab } from '../../types/ide';
import { registerEditor, setFocusedEditor, unregisterEditor } from './editorRegistry';

interface Props {
  groupId: string;
  tab: EditorTab;
}

export const MonacoEditorPane: React.FC<Props> = ({ groupId, tab }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const decorationsRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const ignoreChangeRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);

  const settings = useIdeStore((s) => s.settings);
  const breakpoints = useIdeStore((s) => s.breakpoints);
  const updateTabContent = useIdeStore((s) => s.updateTabContent);
  const setCursorInfo = useIdeStore((s) => s.setCursorInfo);
  const setDiagnosticsForFile = useIdeStore((s) => s.setDiagnosticsForFile);
  const toggleBreakpoint = useIdeStore((s) => s.toggleBreakpoint);
  const saveFile = useIdeStore((s) => s.saveFile);
  const setActiveGroup = useIdeStore((s) => s.setActiveGroup);

  const tabRef = useRef(tab);
  tabRef.current = tab;

  // Mount Monaco instance once per group pane
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const editor = monaco.editor.create(el, {
      theme: settings.theme,
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      lineHeight: settings.lineHeight,
      tabSize: settings.tabSize,
      insertSpaces: settings.insertSpaces,
      wordWrap: settings.wordWrap,
      minimap: { enabled: settings.minimap, renderCharacters: false, maxColumn: 90 },
      lineNumbers: settings.lineNumbers,
      renderWhitespace: settings.renderWhitespace,
      bracketPairColorization: { enabled: settings.bracketPairColorization },
      stickyScroll: { enabled: settings.stickyScroll },
      smoothScrolling: settings.smoothScrolling,
      cursorBlinking: settings.cursorBlinking,
      cursorStyle: settings.cursorStyle,
      fontLigatures: settings.fontLigatures,
      'semanticHighlighting.enabled': true,
      automaticLayout: true,
      glyphMargin: true,
      folding: true,
      foldingHighlight: true,
      guides: { indentation: true, bracketPairs: true },
      padding: { top: 10, bottom: 16 },
      scrollBeyondLastLine: true,
      quickSuggestions: true,
      suggestOnTriggerCharacters: true,
      acceptSuggestionOnEnter: 'on',
      renderLineHighlight: 'all',
      multiCursorModifier: 'alt',
      cursorSmoothCaretAnimation: 'on',
      roundedSelection: false,
    });

    editorRef.current = editor;
    decorationsRef.current = editor.createDecorationsCollection([]);
    registerEditor(groupId, editor);

    const focusDisposable = editor.onDidFocusEditorText(() => {
      setFocusedEditor(editor);
      setActiveGroup(groupId);
    });

    const contentDisposable = editor.onDidChangeModelContent(() => {
      if (ignoreChangeRef.current) return;
      const val = editor.getValue();
      const curTab = tabRef.current;
      updateTabContent(groupId, curTab.id, val);

      const st = useIdeStore.getState();
      if (st.settings.autoSave === 'afterDelay' && curTab.path) {
        if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = window.setTimeout(() => {
          saveFile(groupId, curTab.id);
        }, st.settings.autoSaveDelay);
      }
    });

    const cursorDisposable = editor.onDidChangeCursorSelection(() => {
      const pos = editor.getPosition();
      const sel = editor.getSelection();
      const model = editor.getModel();
      if (!pos || !model) return;
      const selLen = sel && !sel.isEmpty() ? model.getValueInRange(sel).length : 0;
      const text = model.getValue();
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      setCursorInfo(pos.lineNumber, pos.column, selLen, words);
    });

    const mouseDisposable = editor.onMouseDown((e) => {
      if (
        e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN &&
        e.target.position?.lineNumber
      ) {
        const fileKey = tabRef.current.path || tabRef.current.title;
        toggleBreakpoint(fileKey, e.target.position.lineNumber);
      }
    });

    const markerDisposable = monaco.editor.onDidChangeMarkers((uris) => {
      const model = editor.getModel();
      if (!model) return;
      const modelUri = model.uri.toString();
      if (!uris.some((u) => u.toString() === modelUri)) return;

      const markers = monaco.editor.getModelMarkers({ resource: model.uri });
      const filePath = tabRef.current.path || tabRef.current.title;
      const items: DiagnosticItem[] = markers.map((m, idx) => ({
        id: `${filePath}-${m.startLineNumber}-${m.startColumn}-${idx}`,
        filePath,
        fileName: basename(filePath),
        severity:
          m.severity === monaco.MarkerSeverity.Error
            ? 'error'
            : m.severity === monaco.MarkerSeverity.Warning
              ? 'warning'
              : 'info',
        message: m.message,
        line: m.startLineNumber,
        column: m.startColumn,
        source: m.source || tabRef.current.language,
      }));
      setDiagnosticsForFile(filePath, items);
    });

    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
      focusDisposable.dispose();
      contentDisposable.dispose();
      cursorDisposable.dispose();
      mouseDisposable.dispose();
      markerDisposable.dispose();
      unregisterEditor(groupId, editor);
      editor.dispose();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  // Sync active tab model & content
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const safeUriPath = (tab.path || `/${tab.id}/${tab.title}`)
      .replace(/\\/g, '/')
      .replace(/^([a-zA-Z]):/, '/$1:');
    const uri = monaco.Uri.parse(`file://${safeUriPath.startsWith('/') ? '' : '/'}${safeUriPath}`);

    let model = monaco.editor.getModel(uri);
    if (!model) {
      model = monaco.editor.createModel(tab.content, tab.language, uri);
    } else {
      if (model.getLanguageId() !== tab.language) {
        monaco.editor.setModelLanguage(model, tab.language);
      }
      if (model.getValue() !== tab.content) {
        ignoreChangeRef.current = true;
        model.setValue(tab.content);
        ignoreChangeRef.current = false;
      }
    }

    if (editor.getModel() !== model) {
      editor.setModel(model);
    }

    model.updateOptions({
      tabSize: settings.tabSize,
      insertSpaces: settings.insertSpaces,
    });

    // Update word count & cursor immediately on tab switch
    const pos = editor.getPosition() || { lineNumber: 1, column: 1 };
    const text = model.getValue();
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setCursorInfo(pos.lineNumber, pos.column, 0, words);
  }, [tab.id, tab.path, tab.language, tab.content, settings.tabSize, settings.insertSpaces, setCursorInfo]);

  // Reveal target line when jumping from search / problems / outline / go-to-line
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !tab.revealLine) return;
    editor.focus();
    editor.revealLineInCenter(tab.revealLine);
    editor.setPosition({ lineNumber: tab.revealLine, column: tab.revealColumn || 1 });
  }, [tab.revealLine, tab.revealColumn, tab.revealNonce]);

  // Sync editor settings live
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    monaco.editor.setTheme(settings.theme);
    editor.updateOptions({
      fontSize: settings.fontSize,
      fontFamily: settings.fontFamily,
      lineHeight: settings.lineHeight,
      tabSize: settings.tabSize,
      insertSpaces: settings.insertSpaces,
      wordWrap: settings.wordWrap,
      minimap: { enabled: settings.minimap, renderCharacters: false, maxColumn: 90 },
      lineNumbers: settings.lineNumbers,
      renderWhitespace: settings.renderWhitespace,
      bracketPairColorization: { enabled: settings.bracketPairColorization },
      stickyScroll: { enabled: settings.stickyScroll },
      smoothScrolling: settings.smoothScrolling,
      cursorBlinking: settings.cursorBlinking,
      cursorStyle: settings.cursorStyle,
      fontLigatures: settings.fontLigatures,
      'semanticHighlighting.enabled': true,
    });
  }, [settings]);

  // Sync breakpoint gutter decorations
  useEffect(() => {
    const col = decorationsRef.current;
    if (!col) return;
    const fileKey = tab.path || tab.title;
    const fileBps = breakpoints.filter((b) => b.filePath === fileKey && b.enabled);
    col.set(
      fileBps.map((bp) => ({
        range: new monaco.Range(bp.line, 1, bp.line, 1),
        options: {
          isWholeLine: true,
          className: 'ns-breakpoint-line',
          glyphMarginClassName: 'ns-breakpoint-glyph',
          glyphMarginHoverMessage: { value: `Breakpoint at line ${bp.line}` },
        },
      })),
    );
  }, [breakpoints, tab.path, tab.title]);

  return <div ref={containerRef} className="w-full h-full bg-[#121215]" />;
};
