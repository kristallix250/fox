import json
import unittest
from unittest.mock import patch, MagicMock
from cortex_grok import GrokClient, GrokError

class GrokTests(unittest.TestCase):
    @patch.dict("os.environ", {}, clear=True)
    @patch("urllib.request.urlopen")
    def test_missing_key(self, request):
        with self.assertRaises(GrokError):
            GrokClient("fixture").complete([{"role":"user","content":"test"}])
        request.assert_not_called()

    @patch.dict("os.environ", {"XAI_API_KEY":"fixture-key"})
    @patch("urllib.request.urlopen")
    def test_response(self, request):
        response = MagicMock()
        response.read.return_value = json.dumps({"choices":[{"message":{"content":"fixture"}}]}).encode()
        request.return_value.__enter__.return_value = response
        self.assertEqual(GrokClient("fixture").complete([{"role":"user","content":"test"}]), "fixture")
        self.assertEqual(request.call_args.kwargs["timeout"], 20)

    @patch.dict("os.environ", {"XAI_API_KEY":"fixture-key"})
    @patch("urllib.request.urlopen", side_effect=TimeoutError)
    def test_timeout(self, request):
        with self.assertRaises(GrokError):
            GrokClient("fixture").complete([{"role":"user","content":"test"}])
