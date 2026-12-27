from argparse import ArgumentParser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
parser=ArgumentParser()
parser.add_argument('--host',default='127.0.0.1')
parser.add_argument('--port',type=int,default=4173)
parser.add_argument('--strictPort',action='store_true')
args=parser.parse_args()
handler=partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parent))
print(f"Local: http://{args.host}:{args.port}",flush=True)
ThreadingHTTPServer((args.host,args.port),handler).serve_forever()
