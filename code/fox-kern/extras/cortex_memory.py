"""Local opt-in knowledge store; no automatic chat capture or cloud sync."""
import sqlite3
from contextlib import closing

class KnowledgeStore:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS knowledge (namespace TEXT NOT NULL, name TEXT NOT NULL, version INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(namespace,name,version))")

    def put(self, namespace, name, value):
        for item, limit in ((namespace,128),(name,256),(value,100000)):
            if not isinstance(item,str) or not item or len(item)>limit:
                raise ValueError("Invalid knowledge entry")
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            version = db.execute("SELECT COALESCE(MAX(version),0)+1 FROM knowledge WHERE namespace=? AND name=?", (namespace,name)).fetchone()[0]
            db.execute("INSERT INTO knowledge VALUES (?,?,?,?)",(namespace,name,version,value))
            return version

    def get(self, namespace, name):
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT version,value FROM knowledge WHERE namespace=? AND name=? ORDER BY version DESC LIMIT 1",(namespace,name)).fetchone()
            return None if row is None else {"version":row[0],"value":row[1]}

    def delete(self, namespace, name):
        with closing(sqlite3.connect(self.path)) as db, db:
            return db.execute("DELETE FROM knowledge WHERE namespace=? AND name=?",(namespace,name)).rowcount
