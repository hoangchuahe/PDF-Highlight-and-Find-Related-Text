import axios, { type AxiosResponse } from 'axios';
import type { FindRelatedResponse, UploadResponse, HealthResponse, ApiInfo } from '../types';

const API_URL = import.meta.env.VITE_API_URL || '';

/**
 * API Service for PDF Highlighter Backend
 */
class ApiService {
  private baseURL: string;

  constructor(baseURL: string = API_URL) {
    this.baseURL = baseURL;
  }

  /**
   * Health check endpoint
   */
  async healthCheck(): Promise<HealthResponse> {
    const response: AxiosResponse<HealthResponse> = await axios.get(
      `${this.baseURL}/health`
    );
    return response.data;
  }

  /**
   * Get API information
   */
  async getApiInfo(): Promise<ApiInfo> {
    const response: AxiosResponse<ApiInfo> = await axios.get(
      `${this.baseURL}/`
    );
    return response.data;
  }

  /**
   * Upload and validate PDF file
   */
  async uploadPDF(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const response: AxiosResponse<UploadResponse> = await axios.post(
      `${this.baseURL}/api/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  }

  /**
   * Find related text in PDF
   */
  async findRelatedText(file: File, query: string): Promise<FindRelatedResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('query', query);

    const response: AxiosResponse<FindRelatedResponse> = await axios.post(
      `${this.baseURL}/api/find-related-multipart`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  }
}

// Export singleton instance
export const apiService = new ApiService();

// Export class for testing purposes
export default ApiService;
