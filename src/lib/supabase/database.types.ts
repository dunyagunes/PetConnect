export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      admin_events: {
        Row: {
          actor_id: string;
          created_at: string;
          id: string;
          kind: string;
          operation: string;
          prior: string | null;
          reason: string;
          result: string;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          created_at?: string;
          id?: string;
          kind: string;
          operation: string;
          prior?: string | null;
          reason: string;
          result: string;
          target_id: string;
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          operation?: string;
          prior?: string | null;
          reason?: string;
          result?: string;
          target_id?: string;
        };
        Relationships: [];
      };
      adoption_applications: {
        Row: {
          applicant_id: string;
          applicant_name: string | null;
          created_at: string;
          id: string;
          listing_id: string;
          listing_title: string | null;
          motivation: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          applicant_id?: string;
          applicant_name?: string | null;
          created_at?: string;
          id?: string;
          listing_id: string;
          listing_title?: string | null;
          motivation: string;
          status?: string;
        };
        Update: {
          applicant_id?: string;
          applicant_name?: string | null;
          created_at?: string;
          id?: string;
          listing_id?: string;
          listing_title?: string | null;
          motivation?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "adoption_applications_applicant_id_fkey";
            columns: ["applicant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "adoption_applications_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "adoption_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      adoption_listings: {
        Row: {
          birth_month: string | null;
          breed: string | null;
          city: string;
          created_at: string;
          description: string;
          energy: string;
          gallery: string[];
          home_need: string;
          id: string;
          moderated: boolean;
          neutered: string;
          owner_id: string;
          pet_id: string;
          photo_path: string | null;
          revision: number;
          sex: string;
          species: string | null;
          status: string;
          title: string;
          vaccination: string;
          with_kids: string;
          with_pets: string;
        };
        ComputedFields: never;
        Insert: {
          birth_month?: string | null;
          breed?: string | null;
          city: string;
          created_at?: string;
          description: string;
          energy?: string;
          gallery?: string[];
          home_need?: string;
          id?: string;
          moderated?: boolean;
          neutered?: string;
          owner_id?: string;
          pet_id: string;
          photo_path?: string | null;
          revision?: number;
          sex?: string;
          species?: string | null;
          status?: string;
          title: string;
          vaccination?: string;
          with_kids?: string;
          with_pets?: string;
        };
        Update: {
          birth_month?: string | null;
          breed?: string | null;
          city?: string;
          created_at?: string;
          description?: string;
          energy?: string;
          gallery?: string[];
          home_need?: string;
          id?: string;
          moderated?: boolean;
          neutered?: string;
          owner_id?: string;
          pet_id?: string;
          photo_path?: string | null;
          revision?: number;
          sex?: string;
          species?: string | null;
          status?: string;
          title?: string;
          vaccination?: string;
          with_kids?: string;
          with_pets?: string;
        };
        Relationships: [
          {
            foreignKeyName: "adoption_listings_pet_id_owner_id_fkey";
            columns: ["pet_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      appointment_reviews: {
        Row: {
          appointment_id: string;
          body: string;
          created_at: string;
          rating: number;
        };
        ComputedFields: never;
        Insert: {
          appointment_id: string;
          body: string;
          created_at?: string;
          rating: number;
        };
        Update: {
          appointment_id?: string;
          body?: string;
          created_at?: string;
          rating?: number;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_reviews_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: true;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          created_at: string;
          id: string;
          owner_id: string;
          pet_id: string;
          reason: string;
          share_health: boolean;
          slot_id: string;
          status: string;
          visit_span: unknown;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          pet_id: string;
          reason: string;
          share_health?: boolean;
          slot_id: string;
          status?: string;
          visit_span: unknown;
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          pet_id?: string;
          reason?: string;
          share_health?: boolean;
          slot_id?: string;
          status?: string;
          visit_span?: unknown;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_pet_id_owner_id_fkey";
            columns: ["pet_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "appointments_slot_id_fkey";
            columns: ["slot_id"];
            isOneToOne: false;
            referencedRelation: "availability_slots";
            referencedColumns: ["id"];
          },
        ];
      };
      availability_slots: {
        Row: {
          created_at: string;
          ends_at: string;
          id: string;
          is_open: boolean;
          starts_at: string;
          veterinarian_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at: string;
          id?: string;
          is_open?: boolean;
          starts_at: string;
          veterinarian_id?: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string;
          id?: string;
          is_open?: boolean;
          starts_at?: string;
          veterinarian_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "availability_slots_veterinarian_id_fkey";
            columns: ["veterinarian_id"];
            isOneToOne: false;
            referencedRelation: "veterinarians";
            referencedColumns: ["profile_id"];
          },
        ];
      };
      care_members: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          member_id: string;
          pet_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          member_id: string;
          pet_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          member_id?: string;
          pet_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "care_members_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "care_members_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      care_tasks: {
        Row: {
          category: string;
          completed_at: string | null;
          created_at: string;
          due_at: string;
          id: string;
          pet_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          due_at: string;
          id?: string;
          pet_id: string;
          title: string;
        };
        Update: {
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          due_at?: string;
          id?: string;
          pet_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "care_tasks_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      clinics: {
        Row: {
          active: boolean;
          address: string;
          city: string;
          created_at: string;
          id: string;
          name: string;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          address: string;
          city: string;
          created_at?: string;
          id?: string;
          name: string;
          phone?: string | null;
        };
        Update: {
          active?: boolean;
          address?: string;
          city?: string;
          created_at?: string;
          id?: string;
          name?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          hidden: boolean;
          id: string;
          moderated: boolean;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          body: string;
          created_at?: string;
          hidden?: boolean;
          id?: string;
          moderated?: boolean;
          post_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          hidden?: boolean;
          id?: string;
          moderated?: boolean;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          joined_at: string;
          last_read_at: string | null;
          read_through: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id: string;
          joined_at?: string;
          last_read_at?: string | null;
          read_through?: number;
          user_id: string;
        };
        Update: {
          conversation_id?: string;
          joined_at?: string;
          last_read_at?: string | null;
          read_through?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversation_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          channel_key: string;
          created_at: string;
          creator_id: string;
          id: string;
          recipient_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_key?: string;
          created_at?: string;
          creator_id?: string;
          id?: string;
          recipient_id: string;
        };
        Update: {
          channel_key?: string;
          created_at?: string;
          creator_id?: string;
          id?: string;
          recipient_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversations_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount_kurus: number;
          category: string;
          created_at: string;
          id: string;
          note: string | null;
          pet_id: string;
          spent_on: string;
        };
        ComputedFields: never;
        Insert: {
          amount_kurus: number;
          category: string;
          created_at?: string;
          id?: string;
          note?: string | null;
          pet_id: string;
          spent_on?: string;
        };
        Update: {
          amount_kurus?: number;
          category?: string;
          created_at?: string;
          id?: string;
          note?: string | null;
          pet_id?: string;
          spent_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      favorites: {
        Row: {
          adoption_id: string | null;
          created_at: string;
          id: string;
          lost_found_id: string | null;
          user_id: string;
          volunteer_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          adoption_id?: string | null;
          created_at?: string;
          id?: string;
          lost_found_id?: string | null;
          user_id?: string;
          volunteer_id?: string | null;
        };
        Update: {
          adoption_id?: string | null;
          created_at?: string;
          id?: string;
          lost_found_id?: string | null;
          user_id?: string;
          volunteer_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_adoption_id_fkey";
            columns: ["adoption_id"];
            isOneToOne: false;
            referencedRelation: "adoption_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_lost_found_id_fkey";
            columns: ["lost_found_id"];
            isOneToOne: false;
            referencedRelation: "lost_found_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_volunteer_id_fkey";
            columns: ["volunteer_id"];
            isOneToOne: false;
            referencedRelation: "volunteer_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      follows: {
        Row: {
          created_at: string;
          follower_id: string;
          following_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          follower_id?: string;
          following_id: string;
        };
        Update: {
          created_at?: string;
          follower_id?: string;
          following_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey";
            columns: ["follower_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "follows_following_id_fkey";
            columns: ["following_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      guides: {
        Row: {
          category: string;
          intro: string;
          photo: string;
          position: number;
          search_text: string | null;
          slug: string;
          steps: NonNullable<Json>;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          intro: string;
          photo: string;
          position: number;
          search_text?: never;
          slug: string;
          steps: NonNullable<Json>;
          title: string;
        };
        Update: {
          category?: string;
          intro?: string;
          photo?: string;
          position?: number;
          search_text?: never;
          slug?: string;
          steps?: NonNullable<Json>;
          title?: string;
        };
        Relationships: [];
      };
      health_records: {
        Row: {
          clinic: string | null;
          created_at: string;
          document_path: string | null;
          id: string;
          notes: string;
          owner_id: string;
          pet_id: string;
          recorded_on: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          clinic?: string | null;
          created_at?: string;
          document_path?: string | null;
          id?: string;
          notes: string;
          owner_id?: string;
          pet_id: string;
          recorded_on?: string;
          title: string;
        };
        Update: {
          clinic?: string | null;
          created_at?: string;
          document_path?: string | null;
          id?: string;
          notes?: string;
          owner_id?: string;
          pet_id?: string;
          recorded_on?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "health_records_pet_id_owner_id_fkey";
            columns: ["pet_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      likes: {
        Row: {
          comment_id: string | null;
          created_at: string;
          id: string;
          post_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          post_id?: string | null;
          user_id?: string;
        };
        Update: {
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          post_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "likes_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "likes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "likes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lost_found_listings: {
        Row: {
          author_id: string;
          city: string;
          created_at: string;
          description: string;
          district: string | null;
          id: string;
          kind: string;
          latitude: number | null;
          longitude: number | null;
          moderated: boolean;
          observed_at: string;
          pet_id: string | null;
          photo_path: string | null;
          published: boolean;
          revision: number;
          species: string | null;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          city: string;
          created_at?: string;
          description: string;
          district?: string | null;
          id?: string;
          kind: string;
          latitude?: number | null;
          longitude?: number | null;
          moderated?: boolean;
          observed_at: string;
          pet_id?: string | null;
          photo_path?: string | null;
          published?: boolean;
          revision?: number;
          species?: string | null;
          status?: string;
          title: string;
        };
        Update: {
          author_id?: string;
          city?: string;
          created_at?: string;
          description?: string;
          district?: string | null;
          id?: string;
          kind?: string;
          latitude?: number | null;
          longitude?: number | null;
          moderated?: boolean;
          observed_at?: string;
          pet_id?: string | null;
          photo_path?: string | null;
          published?: boolean;
          revision?: number;
          species?: string | null;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lost_found_listings_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lost_found_listings_pet_id_author_id_fkey";
            columns: ["pet_id", "author_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      lost_sightings: {
        Row: {
          created_at: string;
          id: string;
          latitude: number;
          listing_id: string;
          longitude: number;
          note: string;
          reporter_id: string;
          seen_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          latitude: number;
          listing_id: string;
          longitude: number;
          note: string;
          reporter_id?: string;
          seen_at: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          latitude?: number;
          listing_id?: string;
          longitude?: number;
          note?: string;
          reporter_id?: string;
          seen_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lost_sightings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "lost_found_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lost_sightings_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      medications: {
        Row: {
          created_at: string;
          ends_on: string | null;
          id: string;
          instructions: string;
          name: string;
          pet_id: string;
          record_id: string | null;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          instructions: string;
          name: string;
          pet_id: string;
          record_id?: string | null;
          starts_on: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          instructions?: string;
          name?: string;
          pet_id?: string;
          record_id?: string | null;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "medications_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "medications_record_id_pet_id_fkey";
            columns: ["record_id", "pet_id"];
            isOneToOne: false;
            referencedRelation: "health_records";
            referencedColumns: ["id", "pet_id"];
          },
        ];
      };
      messages: {
        Row: {
          body: string;
          client_id: string;
          conversation_id: string;
          created_at: string;
          id: string;
          photo_path: string | null;
          position_no: number;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          client_id?: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          photo_path?: string | null;
          position_no?: number;
          sender_id?: string;
        };
        Update: {
          body?: string;
          client_id?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          photo_path?: string | null;
          position_no?: number;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_sender_id_fkey";
            columns: ["conversation_id", "sender_id"];
            isOneToOne: false;
            referencedRelation: "conversation_members";
            referencedColumns: ["conversation_id", "user_id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          muted: Database["public"]["Enums"]["notification_topic"][];
          recipient_id: string;
          revision: number;
        };
        ComputedFields: never;
        Insert: {
          muted?: Database["public"]["Enums"]["notification_topic"][];
          recipient_id?: string;
          revision?: number;
        };
        Update: {
          muted?: Database["public"]["Enums"]["notification_topic"][];
          recipient_id?: string;
          revision?: number;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          application_id: string | null;
          appointment_id: string | null;
          body: string;
          chat_id: string | null;
          created_at: string;
          due_day: string | null;
          for_vet: boolean;
          id: string;
          kind: string;
          lost_listing_id: string | null;
          message_id: string | null;
          pet_id: string | null;
          read_at: string | null;
          recipient_id: string;
          social_actor_id: string | null;
          social_post_id: string | null;
          task_id: string | null;
          topic: Database["public"]["Enums"]["notification_topic"];
          vaccination_id: string | null;
          volunteer_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          application_id?: string | null;
          appointment_id?: string | null;
          body: string;
          chat_id?: string | null;
          created_at?: string;
          due_day?: string | null;
          for_vet?: boolean;
          id?: string;
          kind: string;
          lost_listing_id?: string | null;
          message_id?: string | null;
          pet_id?: string | null;
          read_at?: string | null;
          recipient_id: string;
          social_actor_id?: string | null;
          social_post_id?: string | null;
          task_id?: string | null;
          topic: Database["public"]["Enums"]["notification_topic"];
          vaccination_id?: string | null;
          volunteer_id?: string | null;
        };
        Update: {
          application_id?: string | null;
          appointment_id?: string | null;
          body?: string;
          chat_id?: string | null;
          created_at?: string;
          due_day?: string | null;
          for_vet?: boolean;
          id?: string;
          kind?: string;
          lost_listing_id?: string | null;
          message_id?: string | null;
          pet_id?: string | null;
          read_at?: string | null;
          recipient_id?: string;
          social_actor_id?: string | null;
          social_post_id?: string | null;
          task_id?: string | null;
          topic?: Database["public"]["Enums"]["notification_topic"];
          vaccination_id?: string | null;
          volunteer_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "adoption_applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_lost_listing_id_fkey";
            columns: ["lost_listing_id"];
            isOneToOne: false;
            referencedRelation: "lost_found_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_social_actor_id_fkey";
            columns: ["social_actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_social_post_id_fkey";
            columns: ["social_post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "care_tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_vaccination_id_fkey";
            columns: ["vaccination_id"];
            isOneToOne: false;
            referencedRelation: "vaccinations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_volunteer_id_fkey";
            columns: ["volunteer_id"];
            isOneToOne: false;
            referencedRelation: "volunteer_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      pet_health_grants: {
        Row: {
          expires_at: string;
          id: string;
          issued_at: string;
          pet_id: string;
          vet_id: string;
        };
        ComputedFields: never;
        Insert: {
          expires_at: string;
          id?: string;
          issued_at?: string;
          pet_id: string;
          vet_id: string;
        };
        Update: {
          expires_at?: string;
          id?: string;
          issued_at?: string;
          pet_id?: string;
          vet_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pet_health_grants_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pet_health_grants_vet_id_fkey";
            columns: ["vet_id"];
            isOneToOne: false;
            referencedRelation: "veterinarians";
            referencedColumns: ["profile_id"];
          },
        ];
      };
      pet_memories: {
        Row: {
          caption: string;
          id: string;
          owner_id: string;
          pet_id: string;
          photo_path: string;
          taken_on: string;
        };
        ComputedFields: never;
        Insert: {
          caption: string;
          id?: string;
          owner_id?: string;
          pet_id: string;
          photo_path: string;
          taken_on: string;
        };
        Update: {
          caption?: string;
          id?: string;
          owner_id?: string;
          pet_id?: string;
          photo_path?: string;
          taken_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pet_memories_pet_id_owner_id_fkey";
            columns: ["pet_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      pet_weights: {
        Row: {
          id: string;
          kg: number;
          measured_on: string;
          pet_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          kg: number;
          measured_on: string;
          pet_id: string;
        };
        Update: {
          id?: string;
          kg?: number;
          measured_on?: string;
          pet_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pet_weights_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      pets: {
        Row: {
          birth_date: string | null;
          breed: string | null;
          created_at: string;
          id: string;
          microchip: string | null;
          name: string;
          owner_id: string;
          photo_path: string | null;
          portrait: string | null;
          qr_code: string | null;
          revision: number;
          sex: string;
          species: string;
        };
        ComputedFields: never;
        Insert: {
          birth_date?: string | null;
          breed?: string | null;
          created_at?: string;
          id?: string;
          microchip?: string | null;
          name: string;
          owner_id?: string;
          photo_path?: string | null;
          portrait?: string | null;
          qr_code?: string | null;
          revision?: number;
          sex?: string;
          species: string;
        };
        Update: {
          birth_date?: string | null;
          breed?: string | null;
          created_at?: string;
          id?: string;
          microchip?: string | null;
          name?: string;
          owner_id?: string;
          photo_path?: string | null;
          portrait?: string | null;
          qr_code?: string | null;
          revision?: number;
          sex?: string;
          species?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pets_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      posts: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          edited_at: string | null;
          hidden: boolean;
          id: string;
          media_path: string | null;
          moderated: boolean;
          question: boolean;
          topic: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          body: string;
          created_at?: string;
          edited_at?: string | null;
          hidden?: boolean;
          id?: string;
          media_path?: string | null;
          moderated?: boolean;
          question?: boolean;
          topic?: string;
          visibility?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          edited_at?: string | null;
          hidden?: boolean;
          id?: string;
          media_path?: string | null;
          moderated?: boolean;
          question?: boolean;
          topic?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          share_avatar: boolean;
          social_bio: string | null;
          suspended_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          role?: Database["public"]["Enums"]["app_role"];
          share_avatar?: boolean;
          social_bio?: string | null;
          suspended_at?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          share_avatar?: boolean;
          social_bio?: string | null;
          suspended_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          adoption_id: string | null;
          comment_id: string | null;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          lost_found_id: string | null;
          message_id: string | null;
          post_id: string | null;
          reason: string;
          reported_user_id: string | null;
          reporter_id: string;
          status: string;
          volunteer_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          adoption_id?: string | null;
          comment_id?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          lost_found_id?: string | null;
          message_id?: string | null;
          post_id?: string | null;
          reason: string;
          reported_user_id?: string | null;
          reporter_id?: string;
          status?: string;
          volunteer_id?: string | null;
        };
        Update: {
          adoption_id?: string | null;
          comment_id?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          lost_found_id?: string | null;
          message_id?: string | null;
          post_id?: string | null;
          reason?: string;
          reported_user_id?: string | null;
          reporter_id?: string;
          status?: string;
          volunteer_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reports_adoption_id_fkey";
            columns: ["adoption_id"];
            isOneToOne: false;
            referencedRelation: "adoption_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_lost_found_id_fkey";
            columns: ["lost_found_id"];
            isOneToOne: false;
            referencedRelation: "lost_found_listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey";
            columns: ["reported_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_volunteer_id_fkey";
            columns: ["volunteer_id"];
            isOneToOne: false;
            referencedRelation: "volunteer_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      role_requests: {
        Row: {
          applicant_email: string;
          applicant_id: string;
          applicant_name: string;
          created_at: string;
          id: string;
          institution: string;
          reference_code: string;
          requested_role: Database["public"]["Enums"]["app_role"];
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          applicant_email: string;
          applicant_id?: string;
          applicant_name: string;
          created_at?: string;
          id?: string;
          institution: string;
          reference_code: string;
          requested_role: Database["public"]["Enums"]["app_role"];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
        };
        Update: {
          applicant_email?: string;
          applicant_id?: string;
          applicant_name?: string;
          created_at?: string;
          id?: string;
          institution?: string;
          reference_code?: string;
          requested_role?: Database["public"]["Enums"]["app_role"];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_requests_applicant_id_fkey";
            columns: ["applicant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_posts: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_posts_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "saved_posts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      social_blocks: {
        Row: {
          blocker_id: string;
          created_at: string;
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          blocker_id?: string;
          created_at?: string;
          target_id: string;
        };
        Update: {
          blocker_id?: string;
          created_at?: string;
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "social_blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "social_blocks_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      social_versions: {
        Row: {
          post_id: string;
          revision: number;
        };
        ComputedFields: never;
        Insert: {
          post_id: string;
          revision?: number;
        };
        Update: {
          post_id?: string;
          revision?: number;
        };
        Relationships: [
          {
            foreignKeyName: "social_versions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: true;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      vaccinations: {
        Row: {
          administered_on: string | null;
          created_at: string;
          entered_by: string | null;
          id: string;
          next_due_on: string | null;
          pet_id: string;
          vaccine: string;
        };
        ComputedFields: never;
        Insert: {
          administered_on?: string | null;
          created_at?: string;
          entered_by?: string | null;
          id?: string;
          next_due_on?: string | null;
          pet_id: string;
          vaccine: string;
        };
        Update: {
          administered_on?: string | null;
          created_at?: string;
          entered_by?: string | null;
          id?: string;
          next_due_on?: string | null;
          pet_id?: string;
          vaccine?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vaccinations_entered_by_fkey";
            columns: ["entered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "vaccinations_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      vet_calendar_versions: {
        Row: {
          revision: number;
          vet_id: string;
        };
        ComputedFields: never;
        Insert: {
          revision?: number;
          vet_id: string;
        };
        Update: {
          revision?: number;
          vet_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vet_calendar_versions_vet_id_fkey";
            columns: ["vet_id"];
            isOneToOne: true;
            referencedRelation: "veterinarians";
            referencedColumns: ["profile_id"];
          },
        ];
      };
      vet_hours: {
        Row: {
          closes: string;
          opens: string;
          veterinarian_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          closes: string;
          opens: string;
          veterinarian_id?: string;
          weekday: number;
        };
        Update: {
          closes?: string;
          opens?: string;
          veterinarian_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "vet_hours_veterinarian_id_fkey";
            columns: ["veterinarian_id"];
            isOneToOne: false;
            referencedRelation: "veterinarians";
            referencedColumns: ["profile_id"];
          },
        ];
      };
      veterinarians: {
        Row: {
          active: boolean;
          biography: string | null;
          clinic_id: string;
          created_at: string;
          profile_id: string;
          public_name: string;
          published: boolean;
          specialty: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          biography?: string | null;
          clinic_id: string;
          created_at?: string;
          profile_id: string;
          public_name: string;
          published?: boolean;
          specialty?: string | null;
        };
        Update: {
          active?: boolean;
          biography?: string | null;
          clinic_id?: string;
          created_at?: string;
          profile_id?: string;
          public_name?: string;
          published?: boolean;
          specialty?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "veterinarians_clinic_id_fkey";
            columns: ["clinic_id"];
            isOneToOne: false;
            referencedRelation: "clinics";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "veterinarians_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      volunteer_applications: {
        Row: {
          applicant_id: string;
          applicant_name: string;
          created_at: string;
          id: string;
          listing_id: string;
          listing_title: string;
          message: string;
          shelter_name: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          applicant_id?: string;
          applicant_name?: string;
          created_at?: string;
          id?: string;
          listing_id: string;
          listing_title?: string;
          message: string;
          shelter_name?: string;
          status?: string;
        };
        Update: {
          applicant_id?: string;
          applicant_name?: string;
          created_at?: string;
          id?: string;
          listing_id?: string;
          listing_title?: string;
          message?: string;
          shelter_name?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "volunteer_applications_applicant_id_fkey";
            columns: ["applicant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "volunteer_applications_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "volunteer_listings";
            referencedColumns: ["id"];
          },
        ];
      };
      volunteer_listings: {
        Row: {
          author_id: string;
          city: string;
          created_at: string;
          description: string;
          ends_at: string | null;
          id: string;
          kind: string;
          moderated: boolean;
          shelter_name: string;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string;
          city: string;
          created_at?: string;
          description: string;
          ends_at?: string | null;
          id?: string;
          kind: string;
          moderated?: boolean;
          shelter_name?: string;
          status?: string;
          title: string;
        };
        Update: {
          author_id?: string;
          city?: string;
          created_at?: string;
          description?: string;
          ends_at?: string | null;
          id?: string;
          kind?: string;
          moderated?: boolean;
          shelter_name?: string;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "volunteer_listings_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      account_active: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_decide: {
        Args: {
          p_action: string;
          p_expected: string;
          p_id: string;
          p_kind: string;
          p_reason: string;
        };
        Returns: boolean;
      };
      admin_metrics: {
        Args: Record<PropertyKey, never>;
        Returns: {
          adopted: number;
          adoptions: number;
          complaints: number;
          lost: number;
          posts_total: number;
          reunited: number;
          shelters: number;
          users_total: number;
          vets: number;
          visits: number;
          volunteers: number;
          waiting: number;
        }[];
      };
      admin_rows: {
        Args: {
          p_category?: string;
          p_page?: number;
          p_section: string;
          p_sort?: string;
          p_state?: string;
          p_term?: string;
        };
        Returns: {
          category: string;
          created_at: string;
          details: string;
          id: string;
          kind: string;
          media: string;
          state: string;
          subtitle: string;
          target_id: string;
          title: string;
          total: number;
        }[];
      };
      admin_trend: {
        Args: Record<PropertyKey, never>;
        Returns: {
          accounts: number;
          month: string;
          posts: number;
          visits: number;
        }[];
      };
      adoption_message: {
        Args: { p_application?: string; p_body: string; p_listing: string };
        Returns: string;
      };
      blocked_people: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          id: string;
        }[];
      };
      care_circle: {
        Args: Record<PropertyKey, never>;
        Returns: {
          active: boolean;
          id: string;
          other_name: string;
          own: boolean;
          pet_id: string;
          pet_name: string;
        }[];
      };
      care_month: {
        Args: { p_month: string; p_pet: string };
        Returns: {
          day: string;
          finished: number;
          total: number;
        }[];
      };
      chat_people: {
        Args: { term: string };
        Returns: {
          display_name: string;
          id: string;
          portrait: string;
        }[];
      };
      chat_rooms: {
        Args: { room?: string; term?: string };
        Returns: {
          blocked_by_me: boolean;
          channel_key: string;
          display_name: string;
          id: string;
          last_sender: string;
          latest: string;
          locked: boolean;
          peer: string;
          peer_seen: number;
          portrait: string;
          preview: string;
          seen: number;
          unread: number;
        }[];
      };
      chat_unread: { Args: Record<PropertyKey, never>; Returns: number };
      community_queue: {
        Args: { p_state: string };
        Returns: {
          author_name: string;
          body: string;
          comment_id: string;
          created_at: string;
          hidden: boolean;
          id: string;
          media_path: string;
          post_id: string;
          reason: string;
          status: string;
        }[];
      };
      configure_vet: {
        Args: {
          p_bio: string;
          p_hours: Json;
          p_name: string;
          p_published: boolean;
          p_specialty: string;
        };
        Returns: undefined;
      };
      conversation_feed: {
        Args: Record<PropertyKey, never>;
        Returns: {
          body: string;
          created_at: string;
          id: string;
          sender_id: string;
        }[];
      };
      create_pet: { Args: { fields: Json }; Returns: string };
      decide_adoption: {
        Args: { p_application: string; p_decision: string; p_listing: string };
        Returns: boolean;
      };
      expense_summary: {
        Args: { p_month: string; p_pet: string };
        Returns: {
          category: string;
          kurus: number;
          month: string;
        }[];
      };
      find_adoptions: {
        Args: { f?: Json };
        Returns: {
          breed: string;
          city: string;
          description: string;
          id: string;
          months: number;
          photo_path: string;
          reasons: string[];
          score: number;
          sex: string;
          species: string;
          title: string;
        }[];
      };
      find_lost: {
        Args: {
          animal?: string;
          area?: string;
          bounds?: number[];
          province?: string;
          q?: string;
          state?: string;
        };
        Returns: {
          city: string;
          description: string;
          district: string;
          id: string;
          kind: string;
          latitude: number;
          longitude: number;
          observed_at: string;
          photo_path: string;
          species: string;
          status: string;
          title: string;
        }[];
      };
      free_times: {
        Args: { p_day: string; p_vet: string };
        Returns: {
          ends_at: string;
          id: string;
          starts_at: string;
        }[];
      };
      lost_message: {
        Args: { p_body: string; p_listing: string; p_report?: string };
        Returns: string;
      };
      mark_chat_read: {
        Args: { p_message: string; p_room: string };
        Returns: boolean;
      };
      my_visits: {
        Args: {
          as_vet?: boolean;
          from_day?: string;
          stage?: string;
          until_day?: string;
        };
        Returns: {
          address: string;
          can_read: boolean;
          city: string;
          clinic: string;
          ends_at: string;
          id: string;
          pet_id: string;
          pet_name: string;
          rating: number;
          reason: string;
          review: string;
          share_health: boolean;
          slot_id: string;
          species: string;
          starts_at: string;
          status: string;
          vet_id: string;
          vet_name: string;
        }[];
      };
      open_chat: { Args: { p_peer: string }; Returns: string };
      pet_identity: {
        Args: { code: string };
        Returns: {
          breed: string;
          name: string;
          portrait: string;
          sex: string;
          species: string;
        }[];
      };
      publish_adoption: {
        Args: { p_data: Json; p_photos: string[] };
        Returns: string;
      };
      read_notifications: { Args: { p_id?: string }; Returns: number };
      set_care_done: {
        Args: { done: boolean; task: string };
        Returns: boolean;
      };
      set_notification_preferences: {
        Args: { p_muted: Database["public"]["Enums"]["notification_topic"][] };
        Returns: undefined;
      };
      set_slot_open: {
        Args: { p_open: boolean; p_slot: string };
        Returns: undefined;
      };
      shared_pets: {
        Args: { target?: string };
        Returns: {
          birth_date: string;
          breed: string;
          id: string;
          name: string;
          sex: string;
          species: string;
        }[];
      };
      social_feed: {
        Args: {
          p_author?: string;
          p_format?: string;
          p_id?: string;
          p_mode?: string;
          p_term?: string;
          p_topic?: string;
        };
        Returns: {
          author_id: string;
          body: string;
          created_at: string;
          display_name: string;
          edited_at: string;
          following: boolean;
          hearts: number;
          id: string;
          liked: boolean;
          media_path: string;
          portrait: string;
          question: boolean;
          replies: number;
          saved: boolean;
          topic: string;
          visibility: string;
        }[];
      };
      social_profile: {
        Args: { target: string };
        Returns: {
          bio: string;
          display_name: string;
          followed: boolean;
          followers: number;
          following: number;
          id: string;
          portrait: string;
        }[];
      };
      social_replies: {
        Args: { target: string };
        Returns: {
          author_id: string;
          body: string;
          created_at: string;
          display_name: string;
          id: string;
          portrait: string;
        }[];
      };
      vet_directory: {
        Args: { p_id?: string; province?: string; q?: string };
        Returns: {
          address: string;
          biography: string;
          city: string;
          clinic: string;
          full_name: string;
          hours: Json;
          id: string;
          next_free: string;
          phone: string;
          reviews: number;
          specialty: string;
          stars: number;
        }[];
      };
      vet_feedback: {
        Args: { p_vet: string };
        Returns: {
          body: string;
          created_at: string;
          rating: number;
        }[];
      };
      vets_for_admin: {
        Args: Record<PropertyKey, never>;
        Returns: {
          display_name: string;
          id: string;
        }[];
      };
    };
    Enums: {
      app_role: "owner" | "veterinarian" | "shelter" | "admin";
      notification_topic:
        | "message"
        | "application"
        | "result"
        | "sighting"
        | "appointment"
        | "vaccination"
        | "task"
        | "comment"
        | "follow"
        | "like"
        | "family"
        | "volunteer"
        | "system";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "veterinarian", "shelter", "admin"],
      notification_topic: [
        "message",
        "application",
        "result",
        "sighting",
        "appointment",
        "vaccination",
        "task",
        "comment",
        "follow",
        "like",
        "family",
        "volunteer",
        "system",
      ],
    },
  },
} as const;
