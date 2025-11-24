/**
 * Ensures image URL is absolute and handles relative paths
 * @param {string} imageUrl - The image URL from the database
 * @returns {string} - Absolute image URL
 */
export const getImageUrl = (imageUrl) => {
  if (!imageUrl) {
    return 'https://via.placeholder.com/400x300?text=No+Image';
  }

  // If it's already a full URL from fakestoreapi, return as is
  // FakeStore API images should work directly without CORS issues
  if (imageUrl.startsWith('https://fakestoreapi.com')) {
    return imageUrl;
  }

  // If already a full URL, return as is
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }

  // If it's a relative path starting with /img/, construct full URL to fakestoreapi
  if (imageUrl.startsWith('/img/')) {
    return `https://fakestoreapi.com${imageUrl}`;
  }

  // If it's just a filename, construct full URL to fakestoreapi
  if (imageUrl.includes('.jpg') || imageUrl.includes('.png') || imageUrl.includes('.jpeg') || imageUrl.includes('.webp')) {
    return `https://fakestoreapi.com/image/${imageUrl}`;
  }

  // Fallback to placeholder
  return 'https://via.placeholder.com/400x300?text=No+Image';
};

/**
 * Handles image load errors by setting a fallback image
 * @param {Event} event - The error event
 */
export const handleImageError = (event) => {
  // Log the failed URL for debugging
  console.log('Image failed to load:', event.target.src);
  
  // Set fallback image
  event.target.src = 'https://via.placeholder.com/400x300?text=Image+Not+Available';
  event.target.style.backgroundColor = '#f0f0f0';
  event.target.onerror = null; // Prevent infinite loop
};

