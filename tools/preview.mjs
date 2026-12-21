import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream'
}

// The Pages build is flat. Serve only its public assets on the loopback interface.
export async function preview(port = 0) {
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const name = path === '/' ? 'index.html' : path.slice(1)
    const type = types[extname(name)]
    if (!type || !/^[a-zA-Z0-9._-]+$/.test(name)) return res.writeHead(404).end()
    try {
      const data = await readFile(new URL('../dist/' + name, import.meta.url))
      res.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-store'}).end(data)
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end()
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  return {server, url: 'http://127.0.0.1:' + server.address().port + '/'}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {url} = await preview(Number(process.env.PORT || 4173))
  console.log('JiggleLab preview at ' + url)
}
