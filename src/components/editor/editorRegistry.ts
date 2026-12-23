import type * as monaco from 'monaco-editor';

let activeEditor: monaco.editor.IStandaloneCodeEditor | null = null;
const editorsByGroup = new Map<string, monaco.editor.IStandaloneCodeEditor>();

export function registerEditor(groupId: string, editor: monaco.editor.IStandaloneCodeEditor) {
  editorsByGroup.set(groupId, editor);
  activeEditor = editor;
}

export function unregisterEditor(groupId: string, editor: monaco.editor.IStandaloneCodeEditor) {
  if (editorsByGroup.get(groupId) === editor) {
    editorsByGroup.delete(groupId);
  }
  if (activeEditor === editor) {
    const first = editorsByGroup.values().next().value ?? null;
    activeEditor = first;
  }
}

export function setFocusedEditor(editor: monaco.editor.IStandaloneCodeEditor) {
  activeEditor = editor;
}

export function getActiveEditor(): monaco.editor.IStandaloneCodeEditor | null {
  return activeEditor;
}

export function runEditorAction(actionId: string) {
  const ed = activeEditor;
  if (!ed) return;
  ed.focus();
  const action = ed.getAction(actionId);
  if (action) {
    action.run();
  } else {
    ed.trigger('nullspace', actionId, null);
  }
}

export function revealInActiveEditor(line: number, column = 1) {
  const ed = activeEditor;
  if (!ed) return;
  ed.focus();
  ed.revealLineInCenter(line);
  ed.setPosition({ lineNumber: line, column });
}

export function formatActiveDocument() {
  const ed = activeEditor;
  if (!ed) return;
  ed.focus();
  const model = ed.getModel();
  if (model && model.getLanguageId() === 'json') {
    try {
      const formatted = JSON.stringify(JSON.parse(model.getValue()), null, 2);
      ed.executeEdits('nullspace-format', [
        {
          range: model.getFullModelRange(),
          text: formatted,
        },
      ]);
      return;
    } catch {
      // fall through to Monaco formatter
    }
  }
  const action = ed.getAction('editor.action.formatDocument');
  if (action) action.run();
}
