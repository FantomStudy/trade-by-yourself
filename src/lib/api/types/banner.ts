export type BannerPlace = "PRODUCT_FEED" | "PROFILE" | "CHATS" | "FAVORITES" | "SIDEBAR";

export interface BannerAuthor {
  id: number;
  fullName: string;
  email?: string;
  phoneNumber?: string | null;
  photo?: string | null;
}

export interface Banner {
  id: number;
  photoUrl: string;
  place: BannerPlace;
  name: string;
  navigateToUrl: string;
  userId: number;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  user?: BannerAuthor;
}

export interface BannerStats {
  id?: number;
  bannerId?: number;
  name?: string;
  bannerName?: string;
  photoUrl?: string;
  navigateToUrl?: string;
  moderateState?: string;
  expiresAt?: string;
  createdAt?: string;
  place: BannerPlace | string;
  totalViews: number;
  uniqueViews?: number;
  viewsByDate?: Array<{
    date: string;
    views: number;
  }>;
}

export interface CreateBannerData {
  image: File;
  place: BannerPlace;
  name: string;
  navigateToUrl: string;
}

export interface UpdateBannerData {
  image?: File;
  place?: BannerPlace;
  name?: string;
  navigateToUrl?: string;
}

export interface GetBannersParams {
  place?: BannerPlace;
}
