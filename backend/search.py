from duckduckgo_search import DDGS
from typing import List, Dict

def search_web(query: str, max_results: int = 3) -> List[Dict[str, str]]:
    """
    Search the web using DuckDuckGo.
    
    Args:
        query: Search query string
        max_results: Maximum number of results to return (default: 3)
    
    Returns:
        List of dictionaries with 'title', 'snippet', and 'url' keys
    """
    try:
        results = []
        with DDGS() as ddgs:
            search_results = ddgs.text(query, max_results=max_results)
            for r in search_results:
                results.append({
                    'title': r.get('title', ''),
                    'snippet': r.get('body', ''),
                    'url': r.get('href', '')
                })
        return results
    except Exception as e:
        print(f"Web search error: {str(e)}")
        return []  # Return empty list on error, don't break the flow
