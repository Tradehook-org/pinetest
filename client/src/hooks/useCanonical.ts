import { useEffect } from 'react';
import { useLocation } from 'wouter';

const BASE_URL = 'https://pinebacktester.com';

/**
 * Hook to manage canonical URL meta tag
 * Automatically updates the canonical link based on current route
 */
export function useCanonical(customPath?: string) {
  const [location] = useLocation();
  
  useEffect(() => {
    const path = customPath || location;
    const canonicalUrl = `${BASE_URL}${path === '/' ? '' : path}`;
    
    // Find or create canonical link element
    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    
    canonicalLink.href = canonicalUrl;
    
    return () => {
      // Cleanup is optional - we keep the canonical tag
    };
  }, [location, customPath]);
}

/**
 * Hook to set page-specific meta tags
 */
export function usePageMeta(options: {
  title?: string;
  description?: string;
  keywords?: string;
}) {
  useEffect(() => {
    const { title, description, keywords } = options;
    
    // Update title
    if (title) {
      document.title = `${title} | Pine Script Strategy Backtester`;
    }
    
    // Update description
    if (description) {
      let metaDesc = document.querySelector('meta[name="description"]') as HTMLMetaElement;
      if (metaDesc) {
        metaDesc.content = description;
      }
    }
    
    // Update keywords
    if (keywords) {
      let metaKeywords = document.querySelector('meta[name="keywords"]') as HTMLMetaElement;
      if (metaKeywords) {
        metaKeywords.content = keywords;
      }
    }
    
    return () => {
      // Reset to defaults on unmount if needed
    };
  }, [options.title, options.description, options.keywords]);
}

export default useCanonical;
