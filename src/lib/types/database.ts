export type StopCategory = 'transport' | 'stay' | 'food' | 'activity';

export type BudgetTier = 'under_100' | '100_200' | '200_350' | '350_plus';

export interface Profile {
  id: string;
  edu_email: string;
  full_name: string;
  home_university: string;
  host_city: string;
  host_country: string;
  instagram_handle: string | null;
  is_verified_student: boolean;
  created_at: string;
}

export interface RouteStop {
  id: string;
  route_id: string;
  day_number: number;
  order_index: number;
  place_name: string;
  city: string;
  category: StopCategory;
  lat: number;
  lng: number;
  cost_eur: number;
  student_hack: string | null;
  affiliate_url: string | null;
  notes: string | null;
}

export interface Route {
  id: string;
  creator_id: string;
  forked_from_id: string | null;
  title: string;
  description: string;
  origin_city: string;
  countries: string[];
  duration_days: number;
  total_budget_eur: number;
  tier: BudgetTier;
  forks_count: number;
  is_published: boolean;
  created_at: string;
}

export interface SavedTrip {
  id: string;
  user_id: string;
  route_id: string;
  planned_start_date: string | null;
  planned_end_date: string | null;
  open_to_buddy: boolean;
  created_at: string;
}

export interface RouteWithDetails extends Route {
  creator: Profile;
  stops: RouteStop[];
}

export interface SavedTripWithDetails extends SavedTrip {
  user: Profile;
  route: RouteWithDetails;
}

export interface RouteCheckIn {
  id: string;
  route_id: string;
  user_id: string;
  visited_month: string; // e.g. "2026-11"
  price_still_accurate: boolean;
  actual_total_eur: number | null;
  note: string;
  created_at: string;
}

export interface RouteCheckInWithUser extends RouteCheckIn {
  user: Profile;
}

export interface DatabaseSchema {
  profiles: Profile[];
  routes: Route[];
  stops: RouteStop[];
  saved_trips: SavedTrip[];
  check_ins?: RouteCheckIn[];
}
