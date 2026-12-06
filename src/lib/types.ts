// Forme des lignes renvoyées par Supabase (écrites à la main d'après les requêtes de l'app).
// shortcut: types non générés, à remplacer par `supabase gen types` si le schéma bouge souvent.

export type MemberType = "adult" | "child" | "baby";

export interface House {
  id: string;
  name: string;
  has_meals: boolean;
}

export interface Room {
  id: string;
  house_id: string;
  name: string;
  floor_or_zone: string | null;
  sort_order: number;
  double_beds: number | null;
  single_beds: number | null;
  baby_beds: number | null;
}

export interface HouseholdMember {
  id: string;
  profile_id: string;
  first_name: string;
  member_type: MemberType;
  sort_order: number;
}

export interface StayAttendee {
  stay_id: string;
  household_member_id: string | null;
  attendee_name: string;
  member_type: MemberType;
}

export interface StayMeal {
  stay_id: string;
  meal_date: string;
  lunch_count: number;
  dinner_count: number;
}

/** Séjour tel que chargé par loadAllStays (avec ses relations). */
export interface Stay {
  id: string;
  house_id: string;
  profile_id: string;
  start_date: string;
  end_date: string;
  notes: string | null;
  houses: Pick<House, "id" | "name" | "has_meals"> | null;
  profiles: { account_name: string } | null;
  stay_attendees: StayAttendee[] | null;
  stay_rooms: { room_id: string; rooms: { name: string } | null }[] | null;
  stay_meals: StayMeal[] | null;
}

export type MealChoice = { lu: boolean; di: boolean };
