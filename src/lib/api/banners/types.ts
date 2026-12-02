export type BannerPlace = "PRODUCT_FEED" | "PROFILE" | "FAVORITES" | "CHATS" | "SIDEBAR";

export interface BannerAuthor {
  id: number;
  fullName: string;
  email?: string;
  phoneNumber?: string | null;
  photo?: string | null;
}

export interface Banner {
  id: number;
  name: string;
  photoUrl: string;
  place: BannerPlace;
  navigateToUrl: string;
  userId: number;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  user?: BannerAuthor;
}

export interface BannerContent {
  image: File;
  place: BannerPlace;
  name: string;
  navigateToUrl: string;
}

export interface BannerStats {
  bannerId: number;
  bannerName: string;
  place: BannerPlace;
  totalViews: number;
  uniqueViews: number;
  viewsByDate: Array<{
    date: string;
    views: number;
  }>;
}
