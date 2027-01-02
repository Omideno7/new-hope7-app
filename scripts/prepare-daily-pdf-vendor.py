"""Materialize exact pinned PDF.js files into an isolated app export (never downloads)."""
import argparse, hashlib
from pathlib import Path
FILES = {
 'legacy/build/pdf.min.mjs': '522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',
 'legacy/build/pdf.worker.min.mjs': 'b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31',
 'LICENSE': '0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594',
}
def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--package',type=Path,required=True,help='pdfjs-dist@6.5.438 directory from verified npm tarball')
 p.add_argument('--export',type=Path,required=True,help='separate existing application export directory')
 a=p.parse_args()
 root=a.export.resolve()
 if not root.is_dir() or (root/'.git').exists() or root==Path.cwd().resolve():
  raise SystemExit('Use a separate application export, not the source checkout')
 import json
 if json.loads((a.package/'package.json').read_text())['version']!='6.5.438':raise SystemExit('Unexpected package version')
 contents={}
 for name,digest in FILES.items():
  value=(a.package/name).read_bytes()
  if hashlib.sha256(value).hexdigest()!=digest:raise SystemExit('Vendor integrity mismatch: '+name)
  contents[Path(name).name]=value
 dest=root/'assets/vendor/pdfjs-6.5.438';dest.mkdir(parents=True,exist_ok=True)
 for name,value in contents.items():
  target=dest/name
  if target.exists() and target.read_bytes()!=value:raise SystemExit('Existing vendor differs: '+name)
  target.write_bytes(value)
 print('Prepared exact PDF.js 6.5.438 module, worker, license in export.')
if __name__=='__main__':main()
