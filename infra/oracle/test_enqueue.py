"""A redirect must never forward the timer's device credential."""
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, build_opener

from enqueue import NoRedirect


class RedirectTest(unittest.TestCase):
    def test_redirect_does_not_reach_another_origin(self):
        received = []

        class Destination(BaseHTTPRequestHandler):
            def do_GET(self):
                received.append(self.headers.get("Authorization"))
                self.send_response(200)
                self.end_headers()

            def log_message(self, *args):
                pass

        target = ThreadingHTTPServer(("127.0.0.1", 0), Destination)

        class Redirect(BaseHTTPRequestHandler):
            def do_POST(self):
                self.send_response(302)
                self.send_header("Location", f"http://127.0.0.1:{target.server_port}/target")
                self.end_headers()

            def log_message(self, *args):
                pass

        origin = ThreadingHTTPServer(("127.0.0.1", 0), Redirect)
        servers = [target, origin]
        threads = [threading.Thread(target=server.serve_forever, daemon=True) for server in servers]
        for thread in threads:
            thread.start()
        try:
            request = Request(f"http://127.0.0.1:{origin.server_port}/job", data=b"{}", headers={"Authorization": "Bearer disposable-test-value"})
            with self.assertRaises(HTTPError) as error:
                build_opener(NoRedirect()).open(request, timeout=3)
            self.assertEqual(error.exception.code, 302)
            self.assertEqual(received, [])
        finally:
            for server in servers:
                server.shutdown()
                server.server_close()
            for thread in threads:
                thread.join(timeout=2)


if __name__ == "__main__":
    unittest.main()
