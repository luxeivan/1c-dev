import ReactMarkdown from 'react-markdown';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';

type Props = { text: string };

/** Разрешаем картинки-вложения (`![alt](/api/files/<id>)`), остальное — по схеме GitHub. */
const schema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    img: ['src', 'alt', 'title'],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: ['http', 'https'],
  },
};

/** Markdown-рендер с санитайзом (§6): используется и на сервере, и в предпросмотре. */
export function MarkdownView({ text }: Props) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeSanitize, schema]]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
