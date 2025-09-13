import { DecentralSocialSDK } from '../DecentralSocialSDK';
import { CreatePostRequest, Post, EngageRequest, EngagementResult, GetPostsRequest, PostsResponse } from '../types/content';
import { ApiClient } from '../utils/ApiClient';
import { ContractUtils } from '../utils/contracts';

export class PostsModule {
  private sdk: DecentralSocialSDK;
  private apiClient: ApiClient;

  constructor(sdk: DecentralSocialSDK) {
    this.sdk = sdk;
    this.apiClient = new ApiClient(sdk.getConfig().apiUrl);
  }

  /**
   * Create a new post and mint as NFT
   */
  async create(request: CreatePostRequest): Promise<Post> {
    try {
      // Upload content to IPFS if needed
      let contentHash = request.content;
      if (request.media) {
        contentHash = await this.uploadToIPFS(request.media);
      }

      // Call smart contract to create post
      const socialContract = ContractUtils.getSocialPlatformContract(this.sdk);
      const tx = await socialContract.createPost(contentHash, request.type);
      const receipt = await tx.wait();

      // Extract post ID from events
      const postCreatedEvent = receipt.logs.find((log: any) => 
        log.topics[0] === socialContract.interface.getEvent('PostCreated').topicHash
      );
      
      if (!postCreatedEvent) {
        throw new Error('Post creation event not found');
      }

      const postId = socialContract.interface.parseLog(postCreatedEvent)?.args.postId;

      // Get full post data from API
      const response = await this.apiClient.get<Post>(`/posts/${postId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to create post: ${error}`);
    }
  }

  /**
   * Get posts from unified feed
   */
  async getFeed(request: GetPostsRequest = {}): Promise<PostsResponse> {
    const params = new URLSearchParams();
    
    if (request.chains) {
      params.append('chains', request.chains.join(','));
    }
    if (request.author) {
      params.append('author', request.author);
    }
    if (request.limit) {
      params.append('limit', request.limit.toString());
    }
    if (request.offset) {
      params.append('offset', request.offset.toString());
    }
    if (request.sortBy) {
      params.append('sortBy', request.sortBy);
    }
    if (request.contentType) {
      params.append('contentType', request.contentType);
    }

    const response = await this.apiClient.get<PostsResponse>(`/posts?${params.toString()}`);
    return response.data;
  }

  /**
   * Get a specific post by ID
   */
  async getPost(postId: string): Promise<Post> {
    const response = await this.apiClient.get<Post>(`/posts/${postId}`);
    return response.data;
  }

  /**
   * Engage with a post (like, share, comment)
   */
  async engage(postId: string, request: EngageRequest): Promise<EngagementResult> {
    try {
      // Call smart contract for engagement
      const socialContract = ContractUtils.getSocialPlatformContract(this.sdk);
      const tx = await socialContract.engageWithPost(postId, request.type);
      const receipt = await tx.wait();

      // Get updated engagement data from API
      const response = await this.apiClient.post<EngagementResult>(`/posts/${postId}/engage`, request);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to engage with post: ${error}`);
    }
  }

  /**
   * Get user's posts
   */
  async getUserPosts(userAddress: string, options: Partial<GetPostsRequest> = {}): Promise<PostsResponse> {
    return this.getFeed({
      ...options,
      author: userAddress
    });
  }

  /**
   * Search posts
   */
  async search(query: string, options: Partial<GetPostsRequest> = {}): Promise<PostsResponse> {
    const params = new URLSearchParams();
    params.append('q', query);
    
    if (options.chains) {
      params.append('chains', options.chains.join(','));
    }
    if (options.limit) {
      params.append('limit', options.limit.toString());
    }
    if (options.contentType) {
      params.append('contentType', options.contentType);
    }

    const response = await this.apiClient.get<PostsResponse>(`/posts/search?${params.toString()}`);
    return response.data;
  }

  /**
   * Upload media to IPFS
   */
  private async uploadToIPFS(media: File | Blob): Promise<string> {
    // Implementation would use IPFS client
    // For now, return a mock hash
    return 'QmMockHash123...';
  }
}