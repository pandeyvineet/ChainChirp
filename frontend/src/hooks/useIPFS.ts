import { useState } from 'react';
import { create } from 'ipfs-http-client';

const ipfsClient = create({
  host: process.env.VITE_IPFS_HOST || 'localhost',
  port: parseInt(process.env.VITE_IPFS_PORT || '5001'),
  protocol: process.env.VITE_IPFS_PROTOCOL || 'http',
});

export const useIPFS = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadToIPFS = async (file: File | Blob): Promise<string> => {
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const result = await ipfsClient.add(file, {
        progress: (prog) => {
          if (file.size > 0) {
            setUploadProgress((prog / file.size) * 100);
          }
        },
      });

      return result.cid.toString();
    } catch (error) {
      console.error('IPFS upload error:', error);
      throw new Error('Failed to upload to IPFS');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const getIPFSUrl = (hash: string): string => {
    const gateway = process.env.VITE_IPFS_GATEWAY || 'https://ipfs.io/ipfs';
    return `${gateway}/${hash}`;
  };

  return {
    uploadToIPFS,
    getIPFSUrl,
    isUploading,
    uploadProgress,
  };
};