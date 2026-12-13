# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX

from flask import Flask, jsonify, request

app = Flask(__name__)

@app.route('/api/enzo', methods=['GET', 'POST'])
def enzo_endpoint():
    if request.method == 'POST':
        data = request.json or {}
        return jsonify({
            "status": "success",
            "message": "Enzo Guard Signal empfangen",
            "data": data
        }), 200
    
    return jsonify({
        "status": "online",
        "service": "Enzo Guard Sentinel"
    }), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=False)
