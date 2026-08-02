import React, { useCallback, useState, useRef, useEffect } from 'react';
import classNames from 'classnames';
// => Tiptap packages
import { useEditor, EditorContent, BubbleMenu, type Editor } from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Heading from '@tiptap/extension-heading';
import BulletList from '@tiptap/extension-bullet-list';
import OrderedList from '@tiptap/extension-ordered-list';
import ListItem from '@tiptap/extension-list-item';
import Blockquote from '@tiptap/extension-blockquote';
import HardBreak from '@tiptap/extension-hard-break';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import CodeBlock from '@tiptap/extension-code-block';
import Link from '@tiptap/extension-link';
import Bold from '@tiptap/extension-bold';
import Underline from '@tiptap/extension-underline';
import Italic from '@tiptap/extension-italic';
import Strike from '@tiptap/extension-strike';
import Code from '@tiptap/extension-code';
import History from '@tiptap/extension-history';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
// Custom
import * as Icons from './Icons';
import { LinkModal } from './LinkModal';

interface TextEditorProps {
  content: string;
  getHtml: (html: string) => void;
}

export const TextEditor: React.FC<TextEditorProps> = ({ content, getHtml }) => {
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced getHtml to prevent focus loss
  const debouncedGetHtml = useCallback(
    (html: string) => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      debounceTimeoutRef.current = setTimeout(() => {
        getHtml(html);
      }, 100); // Shorter debounce for rich text editor
    },
    [getHtml]
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  const editor = useEditor({
    extensions: [
      Document,
      History,
      Paragraph,
      Text,
      Heading.configure({
        levels: [1, 2, 3],
      }),
      ListItem,
      BulletList.configure({
        keepMarks: true,
        keepAttributes: false,
      }),
      OrderedList.configure({
        keepMarks: true,
        keepAttributes: false,
      }),
      Blockquote,
      HardBreak,
      HorizontalRule,
      CodeBlock,
      Link.configure({
        openOnClick: false,
      }),
      Bold,
      Underline,
      Italic,
      Strike,
      Code,
      Table.configure({
        resizable: true,
        HTMLAttributes: {
          class: 'tiptap-table',
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: content,
    onUpdate: ({ editor }) => {
      if (editor) {
        const html = editor.getHTML();
        debouncedGetHtml(html);
      }
    },
    editorProps: {
      attributes: {
        class: 'editor-content',
      },
    },
    immediatelyRender: false,
  });

  // Update editor content when content prop changes (but avoid infinite loops)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, false);
    }
  }, [editor, content]);

  const [modalIsOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState<string>('');

  // Define all callbacks BEFORE any conditional returns
  const openModal = useCallback(
    (e: { preventDefault: () => void }) => {
      e.preventDefault();
      if (editor) {
        setUrl(editor.getAttributes('link').href || '');
        setIsOpen(true);
      }
    },
    [editor]
  );

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setUrl('');
  }, []);

  const saveLink = useCallback(
    (e: { preventDefault: () => void }) => {
      e.preventDefault();
      if (!editor) return;

      if (url) {
        editor
          .chain()
          .focus()
          .extendMarkRange('link')
          .setLink({ href: url, target: '_blank' })
          .run();
      } else {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
      }
      closeModal();
    },
    [editor, url, closeModal]
  );

  const removeLink = useCallback(
    (e: { preventDefault: () => void }) => {
      e.preventDefault();
      if (!editor) return;

      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      closeModal();
    },
    [editor, closeModal]
  );

  const runCommand = useCallback(
    (command: (editor: Editor) => void) =>
      (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        if (editor) {
          command(editor);
        }
      },
    [editor]
  );

  const isInTable = editor?.isActive('table') ?? false;
  const buttonClass = (isActive = false, isDanger = false) =>
    classNames('menu-button', {
      'is-active': isActive,
      'is-danger': isDanger,
    });

  // Early return AFTER all hooks have been called
  if (!editor) {
    return (
      <div className="editor">
        <div className="editor-loading">
          <div className="loading-placeholder">Loading editor...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="editor">
      <div className="menu">
        <div className="toolbar-group">
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) => ed.chain().focus().undo().run())}
            disabled={!editor.can().chain().focus().undo().run()}
            title="Undo"
            aria-label="Undo"
          >
            <Icons.RotateLeft />
          </button>
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) => ed.chain().focus().redo().run())}
            disabled={!editor.can().chain().focus().redo().run()}
            title="Redo"
            aria-label="Redo"
          >
            <Icons.RotateRight />
          </button>
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) =>
              ed.chain().focus().clearNodes().unsetAllMarks().run()
            )}
            title="Clear formatting"
            aria-label="Clear formatting"
          >
            <Icons.ClearFormat />
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={buttonClass(editor.isActive('paragraph'))}
            onClick={runCommand((ed) => ed.chain().focus().setParagraph().run())}
            title="Paragraph"
            aria-label="Paragraph"
          >
            <Icons.Paragraph />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('heading', { level: 1 }))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleHeading({ level: 1 }).run()
            )}
            title="Heading 1"
            aria-label="Heading 1"
          >
            H1
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('heading', { level: 2 }))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleHeading({ level: 2 }).run()
            )}
            title="Heading 2"
            aria-label="Heading 2"
          >
            H2
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('heading', { level: 3 }))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleHeading({ level: 3 }).run()
            )}
            title="Heading 3"
            aria-label="Heading 3"
          >
            H3
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('blockquote'))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleBlockquote().run()
            )}
            title="Blockquote"
            aria-label="Blockquote"
          >
            <Icons.Blockquote />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('codeBlock'))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleCodeBlock().run()
            )}
            title="Code block"
            aria-label="Code block"
          >
            <Icons.CodeBlock />
          </button>
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) =>
              ed.chain().focus().setHorizontalRule().run()
            )}
            title="Horizontal rule"
            aria-label="Horizontal rule"
          >
            <Icons.HorizontalRule />
          </button>
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) =>
              ed.chain().focus().setHardBreak().run()
            )}
            title="Line break"
            aria-label="Line break"
          >
            <Icons.HardBreak />
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={buttonClass(editor.isActive('link'))}
            onClick={openModal}
            title="Link"
            aria-label="Link"
          >
            <Icons.Link />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('bold'))}
            onClick={runCommand((ed) => ed.chain().focus().toggleBold().run())}
            title="Bold"
            aria-label="Bold"
          >
            <Icons.Bold />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('italic'))}
            onClick={runCommand((ed) => ed.chain().focus().toggleItalic().run())}
            title="Italic"
            aria-label="Italic"
          >
            <Icons.Italic />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('underline'))}
            onClick={runCommand((ed) => ed.chain().focus().toggleUnderline().run())}
            title="Underline"
            aria-label="Underline"
          >
            <Icons.Underline />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('strike'))}
            onClick={runCommand((ed) => ed.chain().focus().toggleStrike().run())}
            title="Strikethrough"
            aria-label="Strikethrough"
          >
            <Icons.Strikethrough />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('code'))}
            onClick={runCommand((ed) => ed.chain().focus().toggleCode().run())}
            title="Inline code"
            aria-label="Inline code"
          >
            <Icons.Code />
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={buttonClass(editor.isActive('bulletList'))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleBulletList().run()
            )}
            title="Bullet list"
            aria-label="Bullet list"
          >
            <Icons.BulletList />
          </button>
          <button
            type="button"
            className={buttonClass(editor.isActive('orderedList'))}
            onClick={runCommand((ed) =>
              ed.chain().focus().toggleOrderedList().run()
            )}
            title="Numbered list"
            aria-label="Numbered list"
          >
            <Icons.OrderedList />
          </button>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button
            type="button"
            className={buttonClass()}
            onClick={runCommand((ed) =>
              ed.chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            )}
            title="Insert table"
            aria-label="Insert table"
          >
            <Icons.Table />
          </button>
          <button
            type="button"
            className={buttonClass(false, false)}
            onClick={runCommand((ed) => ed.chain().focus().addColumnBefore().run())}
            disabled={!isInTable}
            title="Add column before"
            aria-label="Add column before"
          >
            <Icons.TableColumnBefore />
          </button>
          <button
            type="button"
            className={buttonClass(false, false)}
            onClick={runCommand((ed) => ed.chain().focus().addColumnAfter().run())}
            disabled={!isInTable}
            title="Add column after"
            aria-label="Add column after"
          >
            <Icons.TableColumnAfter />
          </button>
          <button
            type="button"
            className={buttonClass(false, false)}
            onClick={runCommand((ed) => ed.chain().focus().addRowBefore().run())}
            disabled={!isInTable}
            title="Add row before"
            aria-label="Add row before"
          >
            <Icons.TableRowBefore />
          </button>
          <button
            type="button"
            className={buttonClass(false, false)}
            onClick={runCommand((ed) => ed.chain().focus().addRowAfter().run())}
            disabled={!isInTable}
            title="Add row after"
            aria-label="Add row after"
          >
            <Icons.TableRowAfter />
          </button>
          <button
            type="button"
            className={buttonClass(false, true)}
            onClick={runCommand((ed) => ed.chain().focus().deleteColumn().run())}
            disabled={!isInTable}
            title="Delete column"
            aria-label="Delete column"
          >
            <Icons.TableDeleteColumn />
          </button>
          <button
            type="button"
            className={buttonClass(false, true)}
            onClick={runCommand((ed) => ed.chain().focus().deleteRow().run())}
            disabled={!isInTable}
            title="Delete row"
            aria-label="Delete row"
          >
            <Icons.TableDeleteRow />
          </button>
          <button
            type="button"
            className={buttonClass(false, true)}
            onClick={runCommand((ed) => ed.chain().focus().deleteTable().run())}
            disabled={!isInTable}
            title="Delete table"
            aria-label="Delete table"
          >
            <Icons.TableDelete />
          </button>
        </div>
      </div>

      {editor && (
        <BubbleMenu
          className="bubble-menu-light"
          tippyOptions={{ duration: 150 }}
          editor={editor}
          shouldShow={({ editor, from, to }) => {
            // only show the bubble menu for links.
            return from === to && editor.isActive('link');
          }}
        >
          <button className="button" onClick={openModal}>
            Edit
          </button>
          <button className="button-remove" onClick={removeLink}>
            Remove
          </button>
        </BubbleMenu>
      )}

      <EditorContent editor={editor} />

      <LinkModal
        url={url}
        isOpen={modalIsOpen}
        onRequestClose={closeModal}
        contentLabel="Edit Link Modal"
        closeModal={closeModal}
        onChangeUrl={(e) => setUrl(e.target.value)}
        onSaveLink={saveLink}
        onRemoveLink={removeLink}
      />
    </div>
  );
};
