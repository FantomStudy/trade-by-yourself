export interface Product {
  id: number;
  name: string;
  address: string;
  createdAt: string;
  expiresAt?: string;
  daysUntilExpiration?: number;
  isExpired?: boolean;
  images: string[];
  isFavorited: boolean;
  isHide?: boolean;
  isReserved?: boolean;
  moderateState?: "APPROVED" | "DENIDED" | "DENIED" | "MODERATE" | "AI_REVIEWED" | "DRAFT";
  moderationRejectionReason?: string | null;
  price: number;
  quantity: number;
  subCategoryName?: string;
  userId: number;
  videoUrl?: string | null;
  hasPromotion?: boolean;
  promotionLevel?: number;
  promotionName?: string | null;
  sellerRating?: number | null;
  sellerVerified?: boolean;
  viewsCount?: number;
  todayViewsCount?: number;
  popularityScore?: number;
  badges?: string[];
  hasPaidExtraPhotos?: boolean;
  hasPaidExtraDesc?: boolean;
}

export interface ExtendedProduct extends Product {
  description?: string;
  fieldValues?: Array<{ id: number; [key: string]: number | string }>;
  type: {
    id: number;
    name: string;
    slug: string;
  };
  videoUrl?: string | null;
  category: {
    id: number;
    name: string;
    slug: string;
  };
  seller: {
    id: number;
    fullName: string;
    phoneNumber: string;
    isHidePhone?: boolean;
    profileType: string;
    photo: string | null;
    rating: number;
    reviewsCount: number;
  };
  subCategory: {
    id: number;
    name: string;
    slug: string;
  };
}

export type ModerationFilter =
  | "MODERATE"
  | "MANUAL"
  | "DENIED"
  | "DENIED_MANUAL"
  | "APPROVED_AI"
  | "APPROVED_MANUAL";

export type ModerationState = "DENIDED" | "MODERATE" | "AI_REVIEWED" | "APPROVED";

export interface ModerationProduct {
  id: number;
  name: string;
  price: number;
  images: string[];
  moderateState: ModerationState;
  moderationRejectionReason: string | null;
  rejectedManually?: boolean;
  createdAt: string;
  expiresAt?: string;
  daysUntilExpiration?: number;
  isExpired?: boolean;
  promotionLevel?: number;
  promotionName?: string;
  hasPromotion?: boolean;
  isPaid?: boolean;
  updatedAt: string;
  category: { id: number; name: string };
  subCategory: { id: number; name: string };
  user: {
    id: number;
    fullName: string;
    email: string;
    phoneNumber: string;
  };
}

export interface ModerationProductDetail extends Omit<ModerationProduct, "moderateState"> {
  moderateState: ModerationState;
  description: string;
  videoUrl: string | null;
  type: { id: number; name: string } | null;
  user: ModerationProduct["user"] & { profileType: string };
  fieldValues: Array<{ value: string; field: { id: number; name: string } }>;
}

export interface ModerationProductsResponse {
  items: ModerationProduct[];
  total: number;
  page: number;
  pages: number;
}

export type ProductSortBy =
  | "relevance"
  | "date_desc"
  | "date_asc"
  | "price_asc"
  | "price_desc"
  | "distance"
  | "popularity"
  | "seller_rating";

export interface ProductsQueryParams {
  search?: string;
  categorySlug?: string;
  subCategorySlug?: string;
  typeSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  maxRating?: number;
  state?: string;
  region?: string;
  profileType?: string;
  hasSecureDeal?: boolean;
  fieldValues?: string;
  sortBy?: ProductSortBy;
  page?: number;
  limit?: number;
}

