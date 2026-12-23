# n8n-nodes-gleanly

An [n8n](https://n8n.io) node for [gleanly](https://github.com/JordanManoj/gleanly), the
open-source library that turns web pages, PDFs and scans into clean Markdown for AI. Each
result comes with a quality score, an AI-use verdict (robots.txt, TDMRep, ai.txt) and its
source.

The node talks to your own gleanly server, so nothing goes to a paid API. robots.txt is
always respected.

## Operations

| Operation | What it does | Output |
|---|---|---|
| **Read Page** | One web page or online PDF as clean Markdown | One item: `markdown`, `metadata`, `quality`, `compliance` |
| **Read File** | A PDF, scan, photo, HTML or text file from a binary property. Scans and photos are read by OCR (glyphly, no Tesseract needed) | One item per file |
| **Search Web** | Web search. Every result is read and scored | One item per result: `title`, `url`, `snippet`, `search_score`, then the page |
| **Map Site** | A site's page URLs from sitemaps and links, without reading them | One item per URL |
| **Crawl Site** | Reads the pages of a site or a section (up to 100). Waits until the crawl is finished | One item per page |

Turn off **Split Into Items** to get one item with the whole answer instead.

The node can also be used as a tool by n8n's AI Agent.

## Installation

1. Run a gleanly server. The Docker image is the easiest:

   ```
   docker run -d --name gleanly -p 127.0.0.1:8787:8787 -e GLEANLY_API_KEY=change-me ghcr.io/jordanmanoj/gleanly
   ```

   Or use `pip install "gleanly[server]"` and then `gleanly serve`. If n8n runs in Docker
   Compose, add gleanly as a service there (see the
   [n8n guide](https://jordanmanoj.github.io/gleanly/docs/guide/n8n/)).
2. In n8n, go to **Settings → Community Nodes → Install** and enter `n8n-nodes-gleanly`.

## Credentials

Create a **Gleanly API** credential:

- **Server URL**: where gleanly runs. Use `http://gleanly:8787` in the same Compose file
  as n8n, or `http://host.docker.internal:8787` for a server on the host machine.
- **API Key**: the `GLEANLY_API_KEY` the server was started with.

**Test** checks that the server answers and accepts the key.

## Example workflows

Ready-made workflows are in the gleanly repository, under
[examples/n8n](https://github.com/JordanManoj/gleanly/tree/main/examples/n8n):

- search to clean Markdown;
- a website to a vector database (Qdrant);
- a scan or PDF to a Notion page.

## Compatibility

Tested with n8n 3.7.5 and gleanly 0.1.0a14. Read File needs gleanly 0.1.0a14 or
newer (`POST /v1/load-file`).

## Licence

MIT. gleanly itself is Apache-2.0.
