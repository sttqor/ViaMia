// Типы базы — из Supabase (generate types), руками не править. Поля миграций 20261231* вписаны заранее: применили миграции — выгрузить заново.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agencies: {
        Row: {
          paused_at: string | null
          about: string | null
          address: string | null
          city_id: string
          created_at: string
          doc_paths: string[]
          email: string | null
          founded_year: number | null
          id: string
          inn: string | null
          legal_name: string | null
          license_no: string | null
          logo_url: string | null
          name: string
          owner_user_id: string
          phone: string | null
          reject_reason: string | null
          reviewed_at: string | null
          service_regions: string[]
          status: string
          telegram: string | null
          tourists_per_year: number | null
          verified: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          paused_at?: string | null
          about?: string | null
          address?: string | null
          city_id?: string
          created_at?: string
          doc_paths?: string[]
          email?: string | null
          founded_year?: number | null
          id?: string
          inn?: string | null
          legal_name?: string | null
          license_no?: string | null
          logo_url?: string | null
          name: string
          owner_user_id: string
          phone?: string | null
          reject_reason?: string | null
          reviewed_at?: string | null
          service_regions?: string[]
          status?: string
          telegram?: string | null
          tourists_per_year?: number | null
          verified?: boolean
          website?: string | null
        }
        Update: {
          paused_at?: string | null
          about?: string | null
          address?: string | null
          city_id?: string
          created_at?: string
          doc_paths?: string[]
          email?: string | null
          founded_year?: number | null
          id?: string
          inn?: string | null
          legal_name?: string | null
          license_no?: string | null
          logo_url?: string | null
          name?: string
          owner_user_id?: string
          phone?: string | null
          reject_reason?: string | null
          reviewed_at?: string | null
          service_regions?: string[]
          status?: string
          telegram?: string | null
          tourists_per_year?: number | null
          verified?: boolean
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agencies_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          usd_to_kgs: number
          id: boolean
          min_version: string
          nearby_on: boolean
        }
        ComputedFields: never
        Insert: {
          usd_to_kgs?: number
          id?: boolean
          min_version?: string
          nearby_on?: boolean
        }
        Update: {
          usd_to_kgs?: number
          id?: boolean
          min_version?: string
          nearby_on?: boolean
        }
        Relationships: []
      }
      audit_log: {
        Row: { actor: string | null; actor_role: string; at: string; entity: string; entity_id: string; id: number; new_status: string | null; old_status: string | null; reason: string | null; title: string | null }
        Insert: never
        Update: never
        Relationships: []
      }
      booking_events: {
        Row: {
          booking_id: string
          created_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          pushed_at: string | null
          read_at: string | null
          to_agency: string | null
          to_user: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          id?: string
          kind: string
          payload?: NonNullable<Json>
          pushed_at?: string | null
          read_at?: string | null
          to_agency?: string | null
          to_user?: string | null
        }
        Update: {
          booking_id?: string
          created_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          pushed_at?: string | null
          read_at?: string | null
          to_agency?: string | null
          to_user?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_events_to_agency_fkey"
            columns: ["to_agency"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_events_to_agency_fkey"
            columns: ["to_agency"]
            isOneToOne: false
            referencedRelation: "agency_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_messages: {
        Row: {
          body: string
          booking_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          from_agency: boolean
          from_guide: boolean
          id: string
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          booking_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          from_agency?: boolean
          from_guide?: boolean
          id?: string
          reactions?: NonNullable<Json>
          reply_to?: string | null
          sender_id?: string | null
        }
        Update: {
          body?: string
          booking_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          from_agency?: boolean
          from_guide?: boolean
          id?: string
          reactions?: NonNullable<Json>
          reply_to?: string | null
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "booking_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_requests: {
        Row: {
          currency: string
          usd_to_kgs: number | null
          fee_kgs: number | null
          payment_status: string | null
          payment_ref: string | null
          agency_id: string | null
          agency_note: string | null
          agency_read_at: string | null
          code: string
          contact: string
          created_at: string
          date: string
          decline_reason: string | null
          guests: number
          guide_id: string | null
          id: string
          lang: string | null
          meet_at: string | null
          name: string
          paid_amount: number | null
          paid_at: string | null
          paid_currency: string | null
          payment_id: string | null
          start_time: string | null
          status: string
          total_usd: number | null
          tour_id: string
          tourist_read_at: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          currency?: string
          usd_to_kgs?: number | null
          fee_kgs?: number | null
          payment_status?: never
          payment_ref?: never
          agency_id?: string | null
          agency_note?: string | null
          agency_read_at?: string | null
          code: string
          contact: string
          created_at?: string
          date: string
          decline_reason?: string | null
          guests: number
          guide_id?: string | null
          id?: string
          lang?: string | null
          meet_at?: string | null
          name: string
          paid_amount?: number | null
          paid_at?: string | null
          paid_currency?: string | null
          payment_id?: string | null
          start_time?: string | null
          status?: string
          total_usd?: number | null
          tour_id: string
          tourist_read_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          currency?: string
          usd_to_kgs?: number | null
          fee_kgs?: number | null
          payment_status?: never
          payment_ref?: never
          agency_id?: string | null
          agency_note?: string | null
          agency_read_at?: string | null
          code?: string
          contact?: string
          created_at?: string
          date?: string
          decline_reason?: string | null
          guests?: number
          guide_id?: string | null
          id?: string
          lang?: string | null
          meet_at?: string | null
          name?: string
          paid_amount?: number | null
          paid_at?: string | null
          paid_currency?: string | null
          payment_id?: string | null
          start_time?: string | null
          status?: string
          total_usd?: number | null
          tour_id?: string
          tourist_read_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_requests_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_requests_tour_id_fkey"
            columns: ["tour_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          bbox: number[] | null
          center_lat: number
          center_lng: number
          default_zoom: number
          i18n: NonNullable<Json>
          id: string
          kind: string
          name: string
          places_version: number
          sort: number
          status: string
        }
        ComputedFields: never
        Insert: {
          bbox?: number[] | null
          center_lat: number
          center_lng: number
          default_zoom?: number
          i18n?: NonNullable<Json>
          id: string
          kind?: string
          name: string
          places_version?: number
          sort?: number
          status?: string
        }
        Update: {
          bbox?: number[] | null
          center_lat?: number
          center_lng?: number
          default_zoom?: number
          i18n?: NonNullable<Json>
          id?: string
          kind?: string
          name?: string
          places_version?: number
          sort?: number
          status?: string
        }
        Relationships: []
      }
      facts: {
        Row: {
          body: string[]
          created_at: string
          emoji: string | null
          exp_id: string | null
          i18n: NonNullable<Json>
          id: string
          image: string | null
          link_label: string | null
          link_tab: string | null
          points: string[]
          published: boolean
          short: string | null
          sort: number
          tag: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string[]
          created_at?: string
          emoji?: string | null
          exp_id?: string | null
          i18n?: NonNullable<Json>
          id?: string
          image?: string | null
          link_label?: string | null
          link_tab?: string | null
          points?: string[]
          published?: boolean
          short?: string | null
          sort?: number
          tag?: string | null
          title: string
        }
        Update: {
          body?: string[]
          created_at?: string
          emoji?: string | null
          exp_id?: string | null
          i18n?: NonNullable<Json>
          id?: string
          image?: string | null
          link_label?: string | null
          link_tab?: string | null
          points?: string[]
          published?: boolean
          short?: string | null
          sort?: number
          tag?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "facts_exp_id_fkey"
            columns: ["exp_id"]
            isOneToOne: false
            referencedRelation: "tours"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          active: boolean
          agency_id: string
          created_at: string
          days_off: string[]
          email: string | null
          id: string
          langs: string[]
          name: string
          phone: string | null
          photo_url: string | null
          show_phone: boolean
          user_id: string | null
          agencies: {
            founded_year: number | null
            id: string | null
            logo_url: string | null
            name: string | null
            status: string | null
            tourists_per_year: number | null
            verified: boolean | null
          } | null
        }
        ComputedFields: "agencies"
        Insert: {
          active?: boolean
          agency_id: string
          created_at?: string
          days_off?: string[]
          email?: string | null
          id?: string
          langs?: string[]
          name: string
          phone?: string | null
          photo_url?: string | null
          show_phone?: boolean
          user_id?: string | null
        }
        Update: {
          active?: boolean
          agency_id?: string
          created_at?: string
          days_off?: string[]
          email?: string | null
          id?: string
          langs?: string[]
          name?: string
          phone?: string | null
          photo_url?: string | null
          show_phone?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guides_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guides_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      native_push_tokens: {
        Row: {
          created_at: string
          lang: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lang?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          lang?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nearby_blocks: {
        Row: {
          blocked_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          blocked_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nearby_messages: {
        Row: {
          body: string
          created_at: string
          from_avatar: string | null
          from_id: string
          from_name: string | null
          id: string
          to_avatar: string | null
          to_id: string
          to_name: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          from_avatar?: string | null
          from_id?: string
          from_name?: string | null
          id?: string
          to_avatar?: string | null
          to_id: string
          to_name?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          from_avatar?: string | null
          from_id?: string
          from_name?: string | null
          id?: string
          to_avatar?: string | null
          to_id?: string
          to_name?: string | null
        }
        Relationships: []
      }
      nearby_presence: {
        Row: {
          avatar_url: string | null
          lat: number
          lng: number
          name: string | null
          until: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          lat: number
          lng: number
          name?: string | null
          until: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          avatar_url?: string | null
          lat?: number
          lng?: number
          name?: string | null
          until?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_attempts: {
        Row: {
          amount: number
          booking_id: string
          created_at: string
          currency: string
          payment_id: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          booking_id: string
          created_at?: string
          currency: string
          payment_id?: string | null
          url: string
        }
        Update: {
          amount?: number
          booking_id?: string
          created_at?: string
          currency?: string
          payment_id?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "booking_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      places: {
        Row: {
          cat: string
          city_id: string
          id: string
          info: NonNullable<Json>
          lat: number
          lng: number
          name: string
          published: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cat: string
          city_id: string
          id: string
          info?: NonNullable<Json>
          lat: number
          lng: number
          name?: string
          published?: boolean
          updated_at?: string
        }
        Update: {
          cat?: string
          city_id?: string
          id?: string
          info?: NonNullable<Json>
          lat?: number
          lng?: number
          name?: string
          published?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "places_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          contact: string | null
          id: string
          name: string | null
          route: string[]
          saved: string[]
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          contact?: string | null
          id: string
          name?: string | null
          route?: string[]
          saved?: string[]
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          contact?: string | null
          id?: string
          name?: string | null
          route?: string[]
          saved?: string[]
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          lang: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          lang?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          lang?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          body: string
          context: string | null
          created_at: string
          id: string
          kind: string
          offender_id: string | null
          reason: string
          removed: boolean
          reporter_id: string | null
          resolved_at: string | null
          target_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          context?: string | null
          created_at?: string
          id?: string
          kind: string
          offender_id?: string | null
          reason: string
          removed?: boolean
          reporter_id?: string | null
          resolved_at?: string | null
          target_id: string
        }
        Update: {
          body?: string
          context?: string | null
          created_at?: string
          id?: string
          kind?: string
          offender_id?: string | null
          reason?: string
          removed?: boolean
          reporter_id?: string | null
          resolved_at?: string | null
          target_id?: string
        }
        Relationships: []
      }
      routes: {
        Row: {
          category: string
          city_id: string
          description: string | null
          duration: string
          highlights: string[]
          i18n: NonNullable<Json>
          id: string
          images: string[]
          includes: string[]
          info: NonNullable<Json>
          lat: number
          lng: number
          meeting: string | null
          place: string
          published: boolean
          regions: string[]
          sort: number
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          category: string
          city_id?: never
          description?: string | null
          duration: string
          highlights?: string[]
          i18n?: NonNullable<Json>
          id: string
          images?: string[]
          includes?: string[]
          info?: NonNullable<Json>
          lat: number
          lng: number
          meeting?: string | null
          place: string
          published?: boolean
          regions?: string[]
          sort?: number
          title: string
          type: string
        }
        Update: {
          category?: string
          city_id?: never
          description?: string | null
          duration?: string
          highlights?: string[]
          i18n?: NonNullable<Json>
          id?: string
          images?: string[]
          includes?: string[]
          info?: NonNullable<Json>
          lat?: number
          lng?: number
          meeting?: string | null
          place?: string
          published?: boolean
          regions?: string[]
          sort?: number
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "routes_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_reviews: {
        Row: {
          author_name: string | null
          body: string
          created_at: string
          id: string
          rating: number
          tour_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          rating: number
          tour_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          rating?: number
          tour_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tours: {
        Row: {
          paused_at: string | null
          agency_id: string | null
          agency_name: string | null
          approved_hash: string | null
          badge: string | null
          category: string
          city_id: string
          created_at: string
          description: string | null
          duration: string
          free_cancel: boolean
          group_size: string | null
          highlights: string[]
          i18n: NonNullable<Json>
          id: string
          images: string[]
          includes: string[]
          itinerary: NonNullable<Json>
          langs: string | null
          lat: number
          lng: number
          meeting: string | null
          place: string
          price: number | null
          published: boolean
          published_once: boolean
          rating: number | null
          regions: string[]
          reject_reason: string | null
          reviews: number
          sort: number
          source_url: string | null
          status: string
          submitted_at: string | null
          title: string
          type: string
          updated_at: string
          agencies: {
            founded_year: number | null
            id: string | null
            logo_url: string | null
            name: string | null
            status: string | null
            tourists_per_year: number | null
            verified: boolean | null
          } | null
          tour_content_hash: string | null
        }
        ComputedFields: "agencies" | "tour_content_hash"
        Insert: {
          paused_at?: string | null
          agency_id?: string | null
          agency_name?: string | null
          approved_hash?: string | null
          badge?: string | null
          category: string
          city_id?: never
          created_at?: string
          description?: string | null
          duration: string
          free_cancel?: boolean
          group_size?: string | null
          highlights?: string[]
          i18n?: NonNullable<Json>
          id?: string
          images?: string[]
          includes?: string[]
          itinerary?: NonNullable<Json>
          langs?: string | null
          lat: number
          lng: number
          meeting?: string | null
          place: string
          price?: number | null
          published?: boolean
          published_once?: boolean
          rating?: number | null
          regions?: string[]
          reject_reason?: string | null
          reviews?: number
          sort?: number
          source_url?: string | null
          status?: string
          submitted_at?: string | null
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          paused_at?: string | null
          agency_id?: string | null
          agency_name?: string | null
          approved_hash?: string | null
          badge?: string | null
          category?: string
          city_id?: never
          created_at?: string
          description?: string | null
          duration?: string
          free_cancel?: boolean
          group_size?: string | null
          highlights?: string[]
          i18n?: NonNullable<Json>
          id?: string
          images?: string[]
          includes?: string[]
          itinerary?: NonNullable<Json>
          langs?: string | null
          lat?: number
          lng?: number
          meeting?: string | null
          place?: string
          price?: number | null
          published?: boolean
          published_once?: boolean
          rating?: number | null
          regions?: string[]
          reject_reason?: string | null
          reviews?: number
          sort?: number
          source_url?: string | null
          status?: string
          submitted_at?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tours_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tours_agency_id_fkey"
            columns: ["agency_id"]
            isOneToOne: false
            referencedRelation: "agency_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tours_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      walks: {
        Row: {
          created_at: string
          data: Json
          hidden: boolean
          id: string
        }
        Insert: {
          created_at?: string
          data: Json
          hidden?: boolean
          id: string
        }
        Update: {
          created_at?: string
          data?: Json
          hidden?: boolean
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      agency_cards: {
        Row: {
          founded_year: number | null
          id: string | null
          logo_url: string | null
          name: string | null
          status: string | null
          tourists_per_year: number | null
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          founded_year?: number | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          status?: string | null
          tourists_per_year?: number | null
          verified?: boolean | null
        }
        Update: {
          founded_year?: number | null
          id?: string | null
          logo_url?: string | null
          name?: string | null
          status?: string | null
          tourists_per_year?: number | null
          verified?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_cancel_paid: { Args: { p_booking: string }; Returns: boolean }
      admin_refund_done: { Args: { p_payment: string }; Returns: boolean }
      agencies:
        | {
            Args: { "": Database["public"]["Tables"]["guides"]["Row"] }
            Returns: {
              founded_year: number | null
              id: string | null
              logo_url: string | null
              name: string | null
              status: string | null
              tourists_per_year: number | null
              verified: boolean | null
            }
            SetofOptions: {
              from: "guides"
              to: "agency_cards"
              isOneToOne: true
              isSetofReturn: true
            }
          }
        | {
            Args: { "": Database["public"]["Tables"]["tours"]["Row"] }
            Returns: {
              founded_year: number | null
              id: string | null
              logo_url: string | null
              name: string | null
              status: string | null
              tourists_per_year: number | null
              verified: boolean | null
            }
            SetofOptions: {
              from: "tours"
              to: "agency_cards"
              isOneToOne: true
              isSetofReturn: true
            }
          }
      approved_agency_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      funnel: { Args: { p_days: number }; Returns: Json }
      moderation_pause: { Args: { p_id: string; p_kind: string; p_on: boolean }; Returns: undefined }
      report_tour: { Args: { p_reason: string; p_tour: string }; Returns: undefined }
      track_event: { Args: { p_event: string; p_platform: string; p_tour: string }; Returns: undefined }
      track_usage: { Args: { p_city: string; p_event: string; p_platform: string }; Returns: undefined }
      usage_report: { Args: { p_days: number }; Returns: Json }
      can_see_booking: { Args: { p_booking: string }; Returns: boolean }
      cancel_booking: { Args: { p_code: string }; Returns: boolean }
      chat_read_state: {
        Args: { p_booking: string }
        Returns: {
          agency_read_at: string
          tourist_read_at: string
        }[]
      }
      city_places: { Args: { p_city: string }; Returns: Json }
      claim_guide: { Args: Record<PropertyKey, never>; Returns: number }
      delete_booking_message: {
        Args: { p_id: string }
        Returns: {
          body: string
          booking_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          from_agency: boolean
          from_guide: boolean
          id: string
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      drop_native_push: { Args: { p_token: string }; Returns: undefined }
      drop_push: { Args: { p_endpoint: string }; Returns: undefined }
      edit_booking_message: {
        Args: { p_body: string; p_id: string }
        Returns: {
          body: string
          booking_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          from_agency: boolean
          from_guide: boolean
          id: string
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      expire_stale_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_trusted: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_chat_read: { Args: { p_booking: string }; Returns: undefined }
      mark_events_read: { Args: Record<PropertyKey, never>; Returns: undefined }
      my_agency_folder: { Args: { path: string }; Returns: boolean }
      my_guide_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_live_agencies: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_trip: { Args: { p_booking: string }; Returns: Json }
      agency_tour_stats: {
        Args: { p_agency: string; p_days: number }
        Returns: Json
      }
      agency_unread: { Args: { p_agency: string | null }; Returns: Json }
      booking_guides: { Args: { p_at?: string | null; p_booking: string }; Returns: Json }
      tour_days: { Args: { p_times?: string[]; p_tour: string }; Returns: Json }
      my_trips: { Args: Record<PropertyKey, never>; Returns: Json }
      nearby_blocked: { Args: { other: string }; Returns: boolean }
      nearby_visible: { Args: Record<PropertyKey, never>; Returns: boolean }
      path_ok: { Args: { r: string[] }; Returns: boolean }
      path_open: { Args: { r: string[] }; Returns: boolean }
      payments_live: { Args: Record<PropertyKey, never>; Returns: boolean }
      react_booking_message: {
        Args: { p_emoji: string; p_id: string }
        Returns: {
          body: string
          booking_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          from_agency: boolean
          from_guide: boolean
          id: string
          reactions: NonNullable<Json>
          reply_to: string | null
          sender_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "booking_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remind_stale_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      report_content: {
        Args: { p_kind: string; p_reason: string; p_target: string }
        Returns: undefined
      }
      resolve_report: {
        Args: { p_id: string; p_remove: boolean }
        Returns: boolean
      }
      save_native_push: {
        Args: { p_lang: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      save_push: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_lang: string
          p_p256dh: string
        }
        Returns: undefined
      }
      tour_content_hash: {
        Args: {
          t: Omit<
            Database["public"]["Tables"]["tours"]["Row"],
            Database["public"]["Tables"]["tours"]["ComputedFields"]
          >
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never
