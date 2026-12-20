import tempfile
import unittest
from pathlib import Path
from cortex_memory import KnowledgeStore

class MemoryTests(unittest.TestCase):
    def test_persistence_versions_and_delete(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/"knowledge.db"
            store = KnowledgeStore(path)
            self.assertEqual(store.put("a","key","first"),1)
            self.assertEqual(store.put("a","key","second"),2)
            store.put("b","key","separate")
            reopened = KnowledgeStore(path)
            self.assertEqual(reopened.get("a","key"),{"version":2,"value":"second"})
            self.assertEqual(reopened.get("b","key")["value"],"separate")
            self.assertEqual(reopened.delete("a","key"),2)
            self.assertIsNone(reopened.get("a","key"))
            self.assertIsNotNone(reopened.get("b","key"))
