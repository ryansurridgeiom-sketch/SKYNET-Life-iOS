from pathlib import Path
import importlib.util, os, ssl, subprocess, sys, tempfile, threading
root=Path(__file__).resolve().parents[2]
server_source=Path(sys.argv[1]) if len(sys.argv)>1 else root/'skynet_life/skynet_life_v1.1.7.py'
spec=importlib.util.spec_from_file_location('life',server_source);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
with tempfile.TemporaryDirectory() as tmp:
    m.DATA=Path(tmp)/'data';m.DATA.mkdir();m.FILES_ROOT=Path(tmp)/'files';m.FILES_ROOT.mkdir()
    m.files_available=lambda:True
    m.CONFIG={'salt':'00112233445566778899aabbccddeeff','hash':''};m.CONFIG['hash']=m.pin_hash('12345678',bytes.fromhex(m.CONFIG['salt']))
    subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',str(m.DATA/'key.pem'),'-out',str(m.DATA/'cert.pem'),'-subj','/CN=localhost'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=m.ThreadingHTTPServer(('127.0.0.1',0),m.Handler);m.HOST='127.0.0.1:'+str(server.server_port);m.ORIGIN='https://'+m.HOST
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(m.DATA/'cert.pem',m.DATA/'key.pem');server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:subprocess.run(['node',str(Path(__file__).with_name('finance212.js'))],env={**os.environ,'SKYNET_TEST_ORIGIN':m.ORIGIN,'SKYNET_TEST_JS':str(Path(__file__).with_name('check216.js'))},check=True)
    finally:server.shutdown();server.server_close()
    raw=(m.DATA/'life.sqlite3').read_bytes()
    assert b'FinanceTestUnique_84a239_payment' not in raw and b'FinanceTestUnique_category_71' not in raw, "Plaintext test marker still in database file"
    print("PASS: synthetic legacy finance markers absent from live SQLite file after migration")
