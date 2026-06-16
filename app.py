import re
import time
import logging
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template, request

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_EXPIRY_SECONDS = 600  # 10 minutes cache
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# In-memory cache
feed_cache = {
    "data": None,
    "last_fetched": 0
}

def parse_html_content(html_content):
    """
    Parses the CDATA HTML content from a release note entry.
    Google Cloud release notes follow a structure:
    <h3>Type</h3>
    <p>Details...</p>
    Or sometimes lists and other elements.
    """
    if not html_content:
        return []

    # Regex to find all h3 headings and the content following them
    # (?=<h3>|$) looks ahead for the next <h3> tag or end of string
    pattern = r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)'
    matches = re.findall(pattern, html_content, re.DOTALL)
    
    items = []
    
    if not matches:
        # Fallback if there are no <h3> tags in the content block
        # Treat the entire content as a single 'General' item
        clean_content = html_content.strip()
        if clean_content:
            items.append({
                "type": "General",
                "description": clean_content
            })
        return items

    for match in matches:
        item_type = match[0].strip()
        item_desc = match[1].strip()
        
        # Keep descriptions clean but preserve HTML (paragraphs, links, lists)
        items.append({
            "type": item_type,
            "description": item_desc
        })
        
    return items

def fetch_and_parse_feed():
    """
    Fetches the BigQuery XML release notes feed and parses it.
    """
    headers = {"User-Agent": USER_AGENT}
    try:
        logging.info(f"Fetching BigQuery release notes from {FEED_URL}")
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
    except Exception as e:
        logging.error(f"Error fetching feed: {e}")
        raise RuntimeError(f"Failed to fetch BigQuery release notes: {e}")

    try:
        # Parse Atom XML
        root = ET.fromstring(response.content)
        # Atom feed namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        feed_title = root.find('atom:title', ns)
        feed_title = feed_title.text if feed_title is not None else "BigQuery - Release Notes"
        
        entries = []
        all_individual_items = []
        
        # Stats counter
        stats = {
            "total_days": 0,
            "total_items": 0,
            "categories": {}
        }
        
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            date_str = title.text if title is not None else "Unknown Date"
            
            entry_id = entry.find('atom:id', ns)
            entry_id_str = entry_id.text if entry_id is not None else ""
            
            updated = entry.find('atom:updated', ns)
            updated_str = updated.text if updated is not None else ""
            
            link = entry.find('atom:link', ns)
            link_href = link.attrib.get('href', '') if link is not None else ''
            
            content = entry.find('atom:content', ns)
            content_html = content.text if content is not None else ""
            
            # Parse individual items inside this entry
            items = parse_html_content(content_html)
            
            # Augment items with entry details for unified search & filtering
            parsed_items = []
            for idx, item in enumerate(items):
                # Standardize category name (capitalize)
                category = item['type'].strip().capitalize()
                
                # Stats calculation
                stats['total_items'] += 1
                stats['categories'][category] = stats['categories'].get(category, 0) + 1
                
                item_id = f"{entry_id_str}_item_{idx}"
                parsed_item = {
                    "id": item_id,
                    "date": date_str,
                    "updated": updated_str,
                    "link": link_href,
                    "type": category,
                    "description": item['description']
                }
                parsed_items.append(parsed_item)
                all_individual_items.append(parsed_item)
                
            entries.append({
                "date": date_str,
                "updated": updated_str,
                "link": link_href,
                "id": entry_id_str,
                "items": parsed_items
            })
            
        stats['total_days'] = len(entries)
        
        # Sort categories alphabetically
        stats['categories'] = dict(sorted(stats['categories'].items()))
        
        return {
            "feed_title": feed_title,
            "last_updated": root.find('atom:updated', ns).text if root.find('atom:updated', ns) is not None else "",
            "stats": stats,
            "entries": entries,
            "items": all_individual_items
        }
    except ET.ParseError as pe:
        logging.error(f"XML parsing error: {pe}")
        raise RuntimeError(f"Failed to parse release notes XML: {pe}")
    except Exception as e:
        logging.error(f"Error processing feed data: {e}")
        raise RuntimeError(f"Error parsing feed contents: {e}")

@app.route('/')
def index():
    """
    Render the main application page.
    """
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    """
    API endpoint that returns the BigQuery release notes data.
    Implements cache check and force_refresh check.
    """
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    now = time.time()
    
    # Return from cache if valid
    if not force_refresh and feed_cache["data"] and (now - feed_cache["last_fetched"] < CACHE_EXPIRY_SECONDS):
        logging.info("Serving BigQuery release notes from memory cache")
        return jsonify(feed_cache["data"])
        
    try:
        data = fetch_and_parse_feed()
        feed_cache["data"] = data
        feed_cache["last_fetched"] = now
        return jsonify(data)
    except Exception as e:
        # If fetch fails but we have stale cache, serve it as a fallback
        if feed_cache["data"]:
            logging.warning(f"Fetch failed ({e}). Serving stale cached data as fallback.")
            # Add warning to response
            response_data = dict(feed_cache["data"])
            response_data["warning"] = "Failed to fetch live feed. Showing cached data."
            return jsonify(response_data)
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
