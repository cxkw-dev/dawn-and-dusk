import type { APIRoute } from 'astro';
import { themes } from '../../lib/tool-themes';

export function getStaticPaths() {
  return themes.flatMap(({ files }) => Object.entries(files).map(([path, content]) => ({
    params: { path }, props: { content },
  })));
}

export const GET: APIRoute = ({ props }) => new Response(props.content, {
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});
