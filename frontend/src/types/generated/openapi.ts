export interface paths {
    "/api/v1/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Health */
        get: operations["health_api_v1_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Login */
        post: operations["login_api_v1_login_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Me */
        get: operations["me_api_v1_me_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Logout */
        post: operations["logout_api_v1_logout_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/stages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Stages */
        get: operations["stages_api_v1_stages_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Sessions */
        get: operations["list_sessions_api_v1_sessions_get"];
        put?: never;
        /** Create */
        post: operations["create_api_v1_sessions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/workspaces": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Durable Workspaces */
        get: operations["durable_workspaces_api_v1_workspaces_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/workspaces/dashboard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Workspace Dashboard */
        get: operations["workspace_dashboard_api_v1_workspaces_dashboard_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/workspaces/{session_id}/reopen": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reopen Workspace */
        post: operations["reopen_workspace_api_v1_workspaces__session_id__reopen_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/workspaces/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete Workspace */
        delete: operations["delete_workspace_api_v1_workspaces__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read */
        get: operations["read_api_v1_sessions__session_id__get"];
        put?: never;
        post?: never;
        /** Close */
        delete: operations["close_api_v1_sessions__session_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/scope": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Scope */
        get: operations["get_scope_api_v1_sessions__session_id__scope_get"];
        /** Scope */
        put: operations["scope_api_v1_sessions__session_id__scope_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Events */
        get: operations["events_api_v1_sessions__session_id__events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/stage-advice/{stage}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Advice */
        post: operations["advice_api_v1_sessions__session_id__stage_advice__stage__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/postgres": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Postgres */
        post: operations["postgres_api_v1_sessions__session_id__sources_postgres_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload */
        post: operations["upload_api_v1_sessions__session_id__sources_upload_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/upload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload Candidate */
        post: operations["upload_candidate_api_v1_sessions__session_id__sources_connections_upload_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Status */
        get: operations["status_api_v1_sessions__session_id__sources_get"];
        put?: never;
        post?: never;
        /** Disconnect */
        delete: operations["disconnect_api_v1_sessions__session_id__sources_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Confirmed Schema */
        get: operations["confirmed_schema_api_v1_sessions__session_id__sources_schema_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Health */
        get: operations["health_api_v1_sessions__session_id__sources_health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Test Connection */
        post: operations["test_connection_api_v1_sessions__session_id__sources_test_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Locations */
        post: operations["locations_api_v1_sessions__session_id__sources_locations_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Connect */
        post: operations["connect_api_v1_sessions__session_id__sources_connections_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/candidate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pending Connection */
        get: operations["pending_connection_api_v1_sessions__session_id__sources_connections_candidate_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/{connection_id}/assets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Assets */
        get: operations["assets_api_v1_sessions__session_id__sources_connections__connection_id__assets_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/{connection_id}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview */
        post: operations["preview_api_v1_sessions__session_id__sources_connections__connection_id__preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/{connection_id}/select": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Select */
        post: operations["select_api_v1_sessions__session_id__sources_connections__connection_id__select_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/sources/connections/{connection_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Cancel Candidate */
        delete: operations["cancel_candidate_api_v1_sessions__session_id__sources_connections__connection_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/source-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Types */
        get: operations["types_api_v1_source_types_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/extract": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Run Extract */
        post: operations["run_extract_api_v1_sessions__session_id__metadata_extract_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Catalog */
        get: operations["catalog_api_v1_sessions__session_id__metadata_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/tables": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tables */
        get: operations["tables_api_v1_sessions__session_id__metadata_tables_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/columns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Columns */
        get: operations["columns_api_v1_sessions__session_id__metadata_columns_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview */
        get: operations["preview_api_v1_sessions__session_id__metadata_preview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/analyze": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Analyze */
        post: operations["analyze_api_v1_sessions__session_id__metadata_analyze_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/analysis/relationships": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Relationships */
        get: operations["relationships_api_v1_sessions__session_id__metadata_analysis_relationships_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/metadata/analysis": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Analysis */
        get: operations["get_analysis_api_v1_sessions__session_id__metadata_analysis_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Draft */
        get: operations["get_draft_api_v1_sessions__session_id__ontology_draft_get"];
        /** Replace Draft */
        put: operations["replace_draft_api_v1_sessions__session_id__ontology_draft_put"];
        /** Draft */
        post: operations["draft_api_v1_sessions__session_id__ontology_draft_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/designer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Designer */
        get: operations["designer_api_v1_sessions__session_id__ontology_designer_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/designer/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Check Designer Model */
        post: operations["check_designer_model_api_v1_sessions__session_id__ontology_designer_check_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/designer/layout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Save Layout */
        put: operations["save_layout_api_v1_sessions__session_id__ontology_designer_layout_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/draft/revert": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revert */
        post: operations["revert_api_v1_sessions__session_id__ontology_draft_revert_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/draft/save": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Save */
        post: operations["save_api_v1_sessions__session_id__ontology_draft_save_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/classes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Class */
        post: operations["add_class_api_v1_sessions__session_id__ontology_classes_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/classes/{class_name}/attributes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Attributes */
        put: operations["attributes_api_v1_sessions__session_id__ontology_classes__class_name__attributes_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/classes/{class_name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove Class */
        delete: operations["remove_class_api_v1_sessions__session_id__ontology_classes__class_name__delete"];
        options?: never;
        head?: never;
        /** Rename */
        patch: operations["rename_api_v1_sessions__session_id__ontology_classes__class_name__patch"];
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/relationships": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add Relationship */
        post: operations["add_relationship_api_v1_sessions__session_id__ontology_relationships_post"];
        /** Remove Relationship */
        delete: operations["remove_relationship_api_v1_sessions__session_id__ontology_relationships_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Suggestions */
        get: operations["get_suggestions_api_v1_sessions__session_id__ontology_suggestions_get"];
        put?: never;
        /** Suggestions */
        post: operations["suggestions_api_v1_sessions__session_id__ontology_suggestions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/suggestions/skip": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Skip */
        post: operations["skip_api_v1_sessions__session_id__ontology_suggestions_skip_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/review/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview */
        post: operations["preview_api_v1_sessions__session_id__ontology_review_preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Apply Review */
        post: operations["apply_review_api_v1_sessions__session_id__ontology_review_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate */
        post: operations["validate_api_v1_sessions__session_id__ontology_validate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/validation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Validation Result */
        get: operations["validation_result_api_v1_sessions__session_id__ontology_validation_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve */
        post: operations["approve_api_v1_sessions__session_id__ontology_approve_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Versions */
        get: operations["list_versions_api_v1_sessions__session_id__ontology_versions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/versions/{version}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Version */
        get: operations["get_version_api_v1_sessions__session_id__ontology_versions__version__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/versions/{version}/rollback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rollback */
        post: operations["rollback_api_v1_sessions__session_id__ontology_versions__version__rollback_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/use-approved": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Use Approved */
        post: operations["use_approved_api_v1_sessions__session_id__ontology_use_approved_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/ontology/audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Audit */
        get: operations["audit_api_v1_sessions__session_id__ontology_audit_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/pipeline": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Pipeline */
        get: operations["pipeline_api_v1_sessions__session_id__builds_pipeline_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start */
        post: operations["start_api_v1_sessions__session_id__builds_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Status */
        get: operations["status_api_v1_sessions__session_id__builds_status_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/{job_id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel */
        post: operations["cancel_api_v1_sessions__session_id__builds__job_id__cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/stages/{stage}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Result */
        get: operations["result_api_v1_sessions__session_id__builds_stages__stage__get"];
        put?: never;
        /** Stage */
        post: operations["stage_api_v1_sessions__session_id__builds_stages__stage__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/extracted-rows": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Extracted */
        get: operations["extracted_api_v1_sessions__session_id__builds_extracted_rows_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/cleaning/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Cleaning */
        get: operations["cleaning_api_v1_sessions__session_id__builds_cleaning__kind__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/readiness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Readiness */
        get: operations["readiness_api_v1_sessions__session_id__graphs_readiness_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/entities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Entity Search */
        get: operations["entity_search_api_v1_sessions__session_id__graphs_entities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/entity-neighborhood": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Entity Neighborhood */
        get: operations["entity_neighborhood_api_v1_sessions__session_id__graphs_entity_neighborhood_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/questions/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Question Suggestions */
        get: operations["question_suggestions_api_v1_sessions__session_id__graphs_questions_suggestions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/questions/provider": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Question Provider */
        get: operations["question_provider_api_v1_sessions__session_id__graphs_questions_provider_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/questions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ask Graph */
        post: operations["ask_graph_api_v1_sessions__session_id__graphs_questions_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/graphml/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview Graphml */
        post: operations["preview_graphml_api_v1_sessions__session_id__graphs_graphml_preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/graphml/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish Graphml */
        post: operations["publish_graphml_api_v1_sessions__session_id__graphs_graphml_publish_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/intelligence": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Local Intelligence */
        get: operations["local_intelligence_api_v1_sessions__session_id__graphs_intelligence_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/graphml/neighborhood": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Local Neighborhood Graphml */
        get: operations["local_neighborhood_graphml_api_v1_sessions__session_id__graphs_graphml_neighborhood_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/snapshots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Snapshots */
        get: operations["snapshots_api_v1_sessions__session_id__graphs_snapshots_get"];
        put?: never;
        /** Save Snapshot */
        post: operations["save_snapshot_api_v1_sessions__session_id__graphs_snapshots_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/snapshots/{build_id}/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Promote */
        post: operations["promote_api_v1_sessions__session_id__graphs_snapshots__build_id__current_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/snapshots/{build_id}/download/{artifact}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download */
        get: operations["download_api_v1_sessions__session_id__graphs_snapshots__build_id__download__artifact__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/data": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Data */
        get: operations["data_api_v1_sessions__session_id__graphs_data_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/nodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Nodes */
        get: operations["nodes_api_v1_sessions__session_id__graphs_nodes_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/node": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Node */
        get: operations["node_api_v1_sessions__session_id__graphs_node_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/path": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Path */
        get: operations["path_api_v1_sessions__session_id__graphs_path_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/graphs/metrics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Metrics */
        get: operations["metrics_api_v1_sessions__session_id__graphs_metrics_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/entities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Entity Search */
        get: operations["entity_search_api_v1_graph_projects__project__versions__version__entities_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/entity-neighborhood": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Entity Neighborhood */
        get: operations["entity_neighborhood_api_v1_graph_projects__project__versions__version__entity_neighborhood_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Projects */
        get: operations["projects_api_v1_graph_projects_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Versions */
        get: operations["versions_api_v1_graph_projects__project__versions_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Members */
        get: operations["members_api_v1_graph_projects__project__members_get"];
        /** Grant Viewer */
        put: operations["grant_viewer_api_v1_graph_projects__project__members_put"];
        post?: never;
        /** Revoke Viewer */
        delete: operations["revoke_viewer_api_v1_graph_projects__project__members_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Restore */
        put: operations["restore_api_v1_graph_projects__project__versions__version__current_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete */
        delete: operations["delete_api_v1_graph_projects__project__versions__version__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/analytics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Analytics */
        get: operations["analytics_api_v1_graph_projects__project__versions__version__analytics_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/communities/{index}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Community */
        get: operations["community_api_v1_graph_projects__project__versions__version__communities__index__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/export/{format_name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export */
        get: operations["export_api_v1_graph_projects__project__versions__version__export__format_name__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/schema": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Schema */
        get: operations["schema_api_v1_graph_projects__project__versions__version__schema_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Health */
        get: operations["health_api_v1_graph_projects__project__health_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/compare": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Compare */
        get: operations["compare_api_v1_graph_projects__project__versions__version__compare_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/query": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Query */
        get: operations["query_api_v1_graph_projects__project__versions__version__query_get"];
        put?: never;
        /** Execute Cypher */
        post: operations["execute_cypher_api_v1_graph_projects__project__versions__version__query_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/workspace-items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Workspace Items */
        get: operations["workspace_items_api_v1_graph_projects__project__versions__version__workspace_items_get"];
        /** Store Item */
        put: operations["store_item_api_v1_graph_projects__project__versions__version__workspace_items_put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/neighborhood": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Neighborhood */
        get: operations["neighborhood_api_v1_graph_projects__project__versions__version__neighborhood_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/query-draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Query Draft */
        post: operations["query_draft_api_v1_graph_projects__project__versions__version__query_draft_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/intelligence": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Intelligence */
        get: operations["intelligence_api_v1_graph_projects__project__versions__version__intelligence_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/graphml/neighborhood": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Neighborhood Graphml */
        get: operations["neighborhood_graphml_api_v1_graph_projects__project__versions__version__graphml_neighborhood_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/graph-rag": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Graph Rag */
        post: operations["graph_rag_api_v1_graph_projects__project__versions__version__graph_rag_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/investigate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Investigation */
        post: operations["investigation_api_v1_graph_projects__project__versions__version__investigate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/graph-projects/{project}/versions/{version}/paths": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Paths */
        get: operations["paths_api_v1_graph_projects__project__versions__version__paths_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/builds/published": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reconcile */
        post: operations["reconcile_api_v1_sessions__session_id__builds_published_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/insights": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Insights */
        get: operations["insights_api_v1_sessions__session_id__insights_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/domains": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Domains */
        get: operations["domains_api_v1_domains_get"];
        put?: never;
        /** Create Domain */
        post: operations["create_domain_api_v1_domains_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ontologies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ontologies */
        get: operations["ontologies_api_v1_ontologies_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Events */
        get: operations["events_api_v1_audit_events_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/events/{event_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detail */
        get: operations["detail_api_v1_audit_events__event_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Summary */
        get: operations["summary_api_v1_audit_summary_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Options */
        get: operations["options_api_v1_audit_options_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/build-runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Runs */
        get: operations["runs_api_v1_audit_build_runs_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/audit/export/{format_name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Export */
        get: operations["export_api_v1_audit_export__format_name__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Documents */
        get: operations["list_documents_api_v1_sessions__session_id__documents_get"];
        put?: never;
        /** Upload */
        post: operations["upload_api_v1_sessions__session_id__documents_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents/{identity}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Preview */
        get: operations["preview_api_v1_sessions__session_id__documents__identity__preview_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents/{identity}/claims": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Claims */
        get: operations["claims_api_v1_sessions__session_id__documents__identity__claims_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents/{identity}/evidence/{index}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Evidence */
        get: operations["evidence_api_v1_sessions__session_id__documents__identity__evidence__index__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents/{identity}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel */
        post: operations["cancel_api_v1_sessions__session_id__documents__identity__cancel_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/sessions/{session_id}/documents/activate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Activate */
        post: operations["activate_api_v1_sessions__session_id__documents_activate_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** AIRequest */
        AIRequest: {
            /** Actor */
            actor: string;
            /**
             * Use Groq
             * @default true
             * @constant
             */
            use_groq: true;
            /**
             * Include Samples
             * @default false
             */
            include_samples: boolean;
            /** Allowed Tables */
            allowed_tables?: string[] | null;
        };
        /** ActorRequest */
        ActorRequest: {
            /** Actor */
            actor: string;
        };
        /** AnchoredQuestion */
        AnchoredQuestion: {
            /** Question */
            question: string;
            /** Node Id */
            node_id: string;
        };
        /** ApiAttribute */
        ApiAttribute: {
            /** Name */
            name: string;
            data_type: components["schemas"]["DataType"];
            /**
             * Required
             * @default false
             */
            required: boolean;
            /** Source Column */
            source_column?: string | null;
            /** Normalize */
            normalize?: ("trim" | "lower" | "upper" | "title") | null;
            /**
             * Pii
             * @default false
             */
            pii: boolean;
            /**
             * Description
             * @default
             */
            description: string;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /** ApiClass */
        ApiClass: {
            /** Name */
            name: string;
            /**
             * Description
             * @default
             */
            description: string;
            /** Category */
            category?: string | null;
            /** Attributes */
            attributes?: components["schemas"]["ApiAttribute"][];
            mapping?: components["schemas"]["ApiClassMapping"] | null;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /** ApiClassMapping */
        ApiClassMapping: {
            /** Source Table */
            source_table: string;
            /** Key Columns */
            key_columns: string[];
            /** Resolution Columns */
            resolution_columns?: string[];
            /** Watermark Column */
            watermark_column?: string | null;
        };
        /** ApiOntology */
        ApiOntology: {
            /** Ontology Id */
            ontology_id: string;
            /** Namespace */
            namespace: string;
            /** Name */
            name: string;
            /**
             * Version
             * @default 1
             */
            version: number;
            /** Parent Version */
            parent_version?: number | null;
            /** @default draft */
            status: components["schemas"]["OntologyStatus"];
            /** Classes */
            classes?: components["schemas"]["ApiClass"][];
            /** Relationships */
            relationships?: components["schemas"]["ApiRelationship"][];
            /** Created By */
            created_by: string;
            /** Created At */
            created_at?: string;
            /** Approved By */
            approved_by?: string | null;
            /**
             * Change Note
             * @default
             */
            change_note: string;
        };
        /** ApiRelationship */
        ApiRelationship: {
            /** Name */
            name: string;
            /** Source Class */
            source_class: string;
            /** Target Class */
            target_class: string;
            cardinality: components["schemas"]["Cardinality"];
            /**
             * Directed
             * @default true
             */
            directed: boolean;
            /**
             * Required
             * @default false
             */
            required: boolean;
            /**
             * Allow Cycles
             * @default true
             */
            allow_cycles: boolean;
            /**
             * Multi Edge
             * @default false
             */
            multi_edge: boolean;
            /** Properties */
            properties?: components["schemas"]["ApiAttribute"][];
            mapping?: components["schemas"]["ApiRelationshipMapping"] | null;
            /**
             * Description
             * @default
             */
            description: string;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /** ApiRelationshipMapping */
        ApiRelationshipMapping: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "foreign_key" | "join_table";
            /** Table */
            table: string;
            /** Source Key Columns */
            source_key_columns: string[];
            /** Target Key Columns */
            target_key_columns: string[];
            /** Property Columns */
            property_columns?: string[];
            /** Watermark Column */
            watermark_column?: string | null;
        };
        /** ApprovalRequest */
        ApprovalRequest: {
            /** Author */
            author: string;
            /** Reviewer */
            reviewer: string;
        };
        /** AssetView */
        AssetView: {
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Kind */
            kind: string;
            /** Columns */
            columns: number;
            /** Size Bytes */
            size_bytes?: number | null;
            /** Relationship Origin */
            relationship_origin: string;
        };
        /** AttributeDef */
        AttributeDef: {
            /** Name */
            name: string;
            data_type: components["schemas"]["DataType"];
            /**
             * Required
             * @default false
             */
            required: boolean;
            /** Source Column */
            source_column?: string | null;
            /** Normalize */
            normalize?: ("trim" | "lower" | "upper" | "title") | null;
            /**
             * Pii
             * @default false
             */
            pii: boolean;
            /**
             * Description
             * @default
             */
            description: string;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /** AttributesRequest */
        AttributesRequest: {
            /** Attributes */
            attributes: components["schemas"]["ApiAttribute"][];
        };
        /** AuthUserView */
        AuthUserView: {
            /** Username */
            username: string;
        };
        /** Body_preview_graphml_api_v1_sessions__session_id__graphs_graphml_preview_post */
        Body_preview_graphml_api_v1_sessions__session_id__graphs_graphml_preview_post: {
            /** File */
            file: string;
            /**
             * Label Key
             * @default label
             */
            label_key: string;
            /**
             * Relationship Key
             * @default type
             */
            relationship_key: string;
        };
        /** Body_publish_graphml_api_v1_sessions__session_id__graphs_graphml_publish_post */
        Body_publish_graphml_api_v1_sessions__session_id__graphs_graphml_publish_post: {
            /** File */
            file: string;
            /**
             * Label Key
             * @default label
             */
            label_key: string;
            /**
             * Relationship Key
             * @default type
             */
            relationship_key: string;
        };
        /** BuildRequest */
        BuildRequest: {
            /**
             * Batch Size
             * @default 5000
             */
            batch_size: number;
            /** Business Rules */
            business_rules?: {
                [key: string]: components["schemas"]["Rule"][];
            } | null;
        };
        /** CanvasPoint */
        CanvasPoint: {
            /** X */
            x: number;
            /** Y */
            y: number;
        };
        /**
         * Cardinality
         * @enum {string}
         */
        Cardinality: "1:1" | "1:N" | "N:1" | "M:N";
        /** ClassDef */
        ClassDef: {
            /** Name */
            name: string;
            /**
             * Description
             * @default
             */
            description: string;
            /** Category */
            category?: string | null;
            /**
             * Attributes
             * @default []
             */
            attributes: components["schemas"]["AttributeDef"][];
            mapping?: components["schemas"]["ClassMapping"] | null;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /** ClassMapping */
        ClassMapping: {
            /** Source Table */
            source_table: string;
            /** Key Columns */
            key_columns: string[];
            /**
             * Resolution Columns
             * @default []
             */
            resolution_columns: string[];
            /** Watermark Column */
            watermark_column?: string | null;
        };
        /** ClassRequest */
        ClassRequest: {
            definition: components["schemas"]["ApiClass"];
        };
        /** ColumnInfo */
        ColumnInfo: {
            /** Name */
            name: string;
            /** Pg Type */
            pg_type: string;
            /**
             * Nullable
             * @default true
             */
            nullable: boolean;
            /** Original Type */
            original_type?: string | null;
            /**
             * Source Header
             * @default
             */
            source_header: string;
        };
        /** ConnectionRequest */
        ConnectionRequest: {
            /**
             * Source
             * @enum {string}
             */
            source: "sample" | "csv" | "postgres" | "mssql" | "oracle" | "s3" | "azure_blob" | "azure_adls" | "gcs" | "bigquery";
            /** Name */
            name: string;
            /** Configuration */
            configuration?: {
                [key: string]: string;
            };
        };
        /** ConnectionView */
        ConnectionView: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Source
             * @enum {string}
             */
            source: "sample" | "csv" | "postgres" | "mssql" | "oracle" | "s3" | "azure_blob" | "azure_adls" | "gcs" | "bigquery";
            /** Name */
            name: string;
            /** Connected At */
            connected_at: string;
            /** Duration Ms */
            duration_ms: number;
            /** Database */
            database?: string | null;
            /** Endpoint */
            endpoint?: string | null;
            /** Authentication */
            authentication?: string | null;
            /** Read Only */
            read_only?: boolean | null;
            /**
             * Asset Count
             * @default 0
             */
            asset_count: number;
        };
        /** ConnectorSpec */
        ConnectorSpec: {
            /** Required */
            required: string[];
            /** Optional */
            optional?: string[];
            /** Authentication */
            authentication: {
                [key: string]: string[];
            };
            /** Location */
            location?: string | null;
            /** Formats */
            formats?: string[];
        };
        /** CypherRequest */
        CypherRequest: {
            /** Cypher */
            cypher: string;
        };
        /**
         * DataType
         * @enum {string}
         */
        DataType: "string" | "integer" | "float" | "decimal" | "boolean" | "date" | "datetime" | "json";
        /** Decision */
        Decision: {
            /**
             * Action
             * @enum {string}
             */
            action: "approve" | "edit" | "reject";
            /** Payload */
            payload?: {
                [key: string]: unknown;
            } | null;
        };
        /** DesignerState */
        DesignerState: {
            /** Positions */
            positions?: {
                [key: string]: components["schemas"]["CanvasPoint"];
            };
            ontology: components["schemas"]["Ontology"];
            /** Revision */
            revision: string;
        };
        /** DocumentSelection */
        DocumentSelection: {
            /** Claims */
            claims: {
                [key: string]: number[];
            };
        };
        /** DomainRequest */
        DomainRequest: {
            /** Project */
            project: string;
            /** Business Questions */
            business_questions: string[];
            /**
             * Scope Notes
             * @default
             */
            scope_notes: string;
            /** Columns In Scope */
            columns_in_scope?: string[];
            /** Tables In Scope */
            tables_in_scope?: string[];
            /** Sensitive Columns */
            sensitive_columns?: string[];
            /** Users */
            users?: string[];
            /** Later List */
            later_list?: string[];
            /** Domain Id */
            domain_id?: string | null;
            /** Name */
            name: string;
        };
        /** DraftRequest */
        DraftRequest: {
            /**
             * Mode
             * @enum {string}
             */
            mode: "new" | "schema";
            /**
             * Ontology Id
             * @default knowledge-graph
             */
            ontology_id: string;
            /**
             * Namespace
             * @default com.example.knowledge-graph
             */
            namespace: string;
            /**
             * Name
             * @default Knowledge Graph
             */
            name: string;
            /**
             * Author
             * @default data.modeller
             */
            author: string;
        };
        /** ForeignKey */
        ForeignKey: {
            /** Columns */
            columns: string[];
            /** Ref Table */
            ref_table: string;
            /** Ref Columns */
            ref_columns: string[];
        };
        /** GraphAnswer */
        GraphAnswer: {
            plan: components["schemas"]["GraphQueryPlan"];
            /** Count */
            count: number;
            /** Explanation */
            explanation: string;
            /**
             * Explanation Source
             * @enum {string}
             */
            explanation_source: "ai_evidence_selection" | "calculated" | "gemini_graphrag";
            graph: components["schemas"]["GraphView"];
            /** Rows */
            rows: {
                [key: string]: unknown;
            }[];
            /** Followups */
            followups: string[];
            /**
             * Provider
             * @default groq
             * @enum {string}
             */
            provider: "gemini" | "groq" | "ollama" | "rules" | "enterprise_llm";
            /** Model */
            model?: string | null;
            /** Notice */
            notice?: string | null;
            insights: string[];
            graphrag?: {
                grounded?: boolean;
                retrieved_rows?: number;
                provider?: string;
                model?: string;
                fallback?: string;
            } | null;
            retrieval_engine: "networkx_draft" | "networkx_snapshot" | "neo4j_text2cypher";
        };
        /** GraphEdge */
        GraphEdge: {
            /** Source */
            source: string;
            /** Target */
            target: string;
            /** Key */
            key: string;
            /** Properties */
            properties: {
                [key: string]: unknown;
            };
        };
        /** GraphNode */
        GraphNode: {
            /** Id */
            id: string;
            /** Properties */
            properties: {
                [key: string]: unknown;
            };
        };
        /** GraphQueryPlan */
        GraphQueryPlan: {
            /**
             * Operation
             * @enum {string}
             */
            operation: "entities" | "relationships" | "count_entities" | "count_relationships" | "path" | "insights" | "clarify" | "analytics";
            /** Label */
            label?: string | null;
            /** Relationship */
            relationship?: string | null;
            /** Target Label */
            target_label?: string | null;
            /** Property */
            property?: string | null;
            /** Contains */
            contains?: string | null;
            /** Source Id */
            source_id?: string | null;
            /** Target Id */
            target_id?: string | null;
            analytics?: components["schemas"]["GraphAnalytics"] | null;
        };
        GraphAnalytics: {
            /** Steps */
            steps?: components["schemas"]["TraversalStep"][];
            /** Filters */
            filters?: components["schemas"]["QueryFilter"][];
            /**
             * Measure
             * @enum {string}
             */
            measure: "count_distinct" | "sum" | "average" | "min" | "max";
            /** Position */
            position: number;
            /** Property */
            property?: string | null;
            group_by?: components["schemas"]["QueryField"] | null;
            /**
             * Order
             * @default desc
             * @enum {string}
             */
            order: "asc" | "desc";
            /**
             * Limit
             * @default 10
             */
            limit: number;
        };
        QueryField: {
            /** Position */
            position: number;
            /** Property */
            property: string;
        };
        QueryFilter: {
            /** Position */
            position: number;
            /** Property */
            property: string;
            /**
             * Comparison
             * @enum {string}
             */
            comparison: "equals" | "contains" | "gt" | "gte" | "lt" | "lte";
            /** Literal */
            literal: string;
        };
        TraversalStep: {
            /** Relationship */
            relationship: string;
            /** Label */
            label: string;
            /**
             * Direction
             * @enum {string}
             */
            direction: "out" | "in";
        };
        /** GraphQuestion */
        GraphQuestion: {
            /** Question */
            question: string;
        };
        /** GraphQuestionRequest */
        GraphQuestionRequest: {
            /** Question */
            question: string;
            /** Previous Question */
            previous_question?: string | null;
            /** Ontology Id */
            ontology_id?: string | null;
            /** Build Id */
            build_id?: string | null;
            /**
             * Mode
             * @default auto
             * @enum {string}
             */
            mode: "auto" | "standard" | "reasoning" | "local";
        };
        /** GraphView */
        GraphView: {
            /** Nodes */
            nodes: components["schemas"]["GraphNode"][];
            /** Edges */
            edges: components["schemas"]["GraphEdge"][];
            /** Total Nodes */
            total_nodes: number;
            /** Total Edges */
            total_edges: number;
            /** Truncated */
            truncated: boolean;
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** InsightsBucket */
        InsightsBucket: {
            /** Label */
            label: string;
            /** Records */
            records: number;
            /** Total */
            total?: number | null;
        };
        /** InsightsField */
        InsightsField: {
            /** Name */
            name: string;
            /**
             * Role
             * @enum {string}
             */
            role: "measure" | "date" | "category";
            /** Semantic */
            semantic: string;
        };
        /** InsightsFinding */
        InsightsFinding: {
            /** Title */
            title: string;
            /** Explanation */
            explanation: string;
            /** Metric */
            metric: string;
            /**
             * Target
             * @enum {string}
             */
            target: "distribution" | "trends" | "quality" | "network";
        };
        /** InsightsGraph */
        InsightsGraph: {
            /** Metrics */
            metrics: components["schemas"]["InsightsMetric"][];
            /** Entity Types */
            entity_types: string[];
            /** Entities */
            entities: components["schemas"]["InsightsBucket"][];
            /** Relationships */
            relationships: components["schemas"]["InsightsBucket"][];
            /** Communities */
            communities: components["schemas"]["InsightsBucket"][];
            topology: components["schemas"]["GraphView"];
            /** Dependencies */
            dependencies: components["schemas"]["InsightsBucket"][];
            /** Most Connected */
            most_connected: components["schemas"]["InsightsBucket"][];
        };
        /** InsightsMetric */
        InsightsMetric: {
            /** Label */
            label: string;
            /** Value */
            value: number | null;
            /** Definition */
            definition: string;
            /** Unit */
            unit?: string | null;
        };
        /** InsightsQuality */
        InsightsQuality: {
            /** Dataset */
            dataset: string;
            /** Issue */
            issue: string;
            /** Count */
            count: number;
            /** Severity */
            severity: string;
        };
        /** InsightsResponse */
        InsightsResponse: {
            /**
             * Refreshed At
             * Format: date-time
             */
            refreshed_at: string;
            /** Source */
            source: string | null;
            /** Tables */
            tables: string[];
            /** Table */
            table: string | null;
            /** Fields */
            fields: components["schemas"]["InsightsField"][];
            /** Scanned */
            scanned: number;
            /** Row Limit */
            row_limit: number;
            /** Truncated */
            truncated: boolean;
            /** Dimension */
            dimension: string | null;
            /** Measure */
            measure: string | null;
            /** Date Field */
            date_field: string | null;
            /** Metrics */
            metrics: components["schemas"]["InsightsMetric"][];
            /** Distribution */
            distribution: components["schemas"]["InsightsBucket"][];
            /** Trends */
            trends: components["schemas"]["InsightsBucket"][];
            /** Quality */
            quality: components["schemas"]["InsightsQuality"][];
            graph: components["schemas"]["InsightsGraph"] | null;
            /** Findings */
            findings: components["schemas"]["InsightsFinding"][];
        };
        /** LoginRequest */
        LoginRequest: {
            /** Username */
            username: string;
            /** Password */
            password: string;
        };
        /** MemberRequest */
        MemberRequest: {
            /** Username */
            username: string;
        };
        /** Ontology */
        Ontology: {
            /** Ontology Id */
            ontology_id: string;
            /** Namespace */
            namespace: string;
            /** Name */
            name: string;
            /**
             * Version
             * @default 1
             */
            version: number;
            /** Parent Version */
            parent_version?: number | null;
            /** @default draft */
            status: components["schemas"]["OntologyStatus"];
            /**
             * Classes
             * @default []
             */
            classes: components["schemas"]["ClassDef"][];
            /**
             * Relationships
             * @default []
             */
            relationships: components["schemas"]["RelationshipDef"][];
            /**
             * Created By
             * @default system
             */
            created_by: string;
            /** Created At */
            created_at?: string;
            /** Approved By */
            approved_by?: string | null;
            /**
             * Change Note
             * @default
             */
            change_note: string;
        };
        /** OntologyLayout */
        OntologyLayout: {
            /** Positions */
            positions?: {
                [key: string]: components["schemas"]["CanvasPoint"];
            };
        };
        /** OntologyRequest */
        OntologyRequest: {
            ontology: components["schemas"]["ApiOntology"];
        };
        /**
         * OntologyStatus
         * @enum {string}
         */
        OntologyStatus: "draft" | "pending_review" | "approved" | "rejected" | "superseded";
        /** OntologySummary */
        OntologySummary: {
            /** Id */
            id: string;
            /** Name */
            name: string;
            /** Version */
            version: number;
            /** Status */
            status: string;
            /** Classes */
            classes: number;
            /** Relationships */
            relationships: number;
        };
        /**
         * Origin
         * @enum {string}
         */
        Origin: "manual" | "ai" | "hybrid";
        /** Page[AssetView] */
        Page_AssetView_: {
            /** Items */
            items: components["schemas"]["AssetView"][];
            /** Total */
            total: number;
            /** Offset */
            offset: number;
            /** Limit */
            limit: number;
        };
        /** Page[dict] */
        Page_dict_: {
            /** Items */
            items: {
                [key: string]: unknown;
            }[];
            /** Total */
            total: number;
            /** Offset */
            offset: number;
            /** Limit */
            limit: number;
        };
        /** PostgresRequest */
        PostgresRequest: {
            /** Host */
            host: string;
            /**
             * Port
             * @default 5432
             */
            port: number;
            /** Dbname */
            dbname: string;
            /** User */
            user: string;
            /**
             * Password
             * Format: password
             */
            password: string;
            /**
             * Sslmode
             * @default prefer
             * @enum {string}
             */
            sslmode: "disable" | "allow" | "prefer" | "require" | "verify-ca" | "verify-full";
            /** Schemas */
            schemas?: string[];
        };
        /** PreviewRequest */
        PreviewRequest: {
            /** Asset */
            asset: string;
            /** Columns */
            columns?: string[] | null;
            /**
             * Limit
             * @default 10
             */
            limit: number;
        };
        /** PreviewView */
        PreviewView: {
            /** Columns */
            columns: components["schemas"]["ColumnInfo"][];
            /** Rows */
            rows: {
                [key: string]: unknown;
            }[];
        };
        /** RelationshipDef */
        RelationshipDef: {
            /** Name */
            name: string;
            /** Source Class */
            source_class: string;
            /** Target Class */
            target_class: string;
            cardinality: components["schemas"]["Cardinality"];
            /**
             * Directed
             * @default true
             */
            directed: boolean;
            /**
             * Required
             * @default false
             */
            required: boolean;
            /**
             * Allow Cycles
             * @default true
             */
            allow_cycles: boolean;
            /**
             * Multi Edge
             * @default false
             */
            multi_edge: boolean;
            /**
             * Properties
             * @default []
             */
            properties: components["schemas"]["AttributeDef"][];
            mapping?: components["schemas"]["RelationshipMapping"] | null;
            /**
             * Description
             * @default
             */
            description: string;
            /** @default manual */
            origin: components["schemas"]["Origin"];
        };
        /**
         * RelationshipMapping
         * @description Every relationship is read from ONE table whose rows are edges.
         */
        RelationshipMapping: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "foreign_key" | "join_table";
            /** Table */
            table: string;
            /** Source Key Columns */
            source_key_columns: string[];
            /** Target Key Columns */
            target_key_columns: string[];
            /**
             * Property Columns
             * @default []
             */
            property_columns: string[];
            /** Watermark Column */
            watermark_column?: string | null;
        };
        /** RelationshipRequest */
        RelationshipRequest: {
            definition: components["schemas"]["ApiRelationship"];
        };
        /** RenameRequest */
        RenameRequest: {
            /** Name */
            name: string;
        };
        /** Result[AuthUserView] */
        Result_AuthUserView_: {
            data: components["schemas"]["AuthUserView"];
        };
        /** Result[ConnectionView] */
        Result_ConnectionView_: {
            data: components["schemas"]["ConnectionView"];
        };
        /** Result[DesignerState] */
        Result_DesignerState_: {
            data: components["schemas"]["DesignerState"];
        };
        /** Result[GraphAnswer] */
        Result_GraphAnswer_: {
            data: components["schemas"]["GraphAnswer"];
        };
        /** Result[GraphView] */
        Result_GraphView_: {
            data: components["schemas"]["GraphView"];
        };
        /** Result[InsightsResponse] */
        Result_InsightsResponse_: {
            data: components["schemas"]["InsightsResponse"];
        };
        /** Result[OntologyLayout] */
        Result_OntologyLayout_: {
            data: components["schemas"]["OntologyLayout"];
        };
        /** Result[Ontology] */
        Result_Ontology_: {
            data: components["schemas"]["Ontology"];
        };
        /** Result[Page[AssetView]] */
        Result_Page_AssetView__: {
            data: components["schemas"]["Page_AssetView_"];
        };
        /** Result[Page[dict]] */
        Result_Page_dict__: {
            data: components["schemas"]["Page_dict_"];
        };
        /** Result[PreviewView] */
        Result_PreviewView_: {
            data: components["schemas"]["PreviewView"];
        };
        /** Result[SavedDomain] */
        Result_SavedDomain_: {
            data: components["schemas"]["SavedDomain"];
        };
        /** Result[SchemaCatalog] */
        Result_SchemaCatalog_: {
            data: components["schemas"]["SchemaCatalog"];
        };
        /** Result[SessionView] */
        Result_SessionView_: {
            data: components["schemas"]["SessionView"];
        };
        /** Result[StageAdvice] */
        Result_StageAdvice_: {
            data: components["schemas"]["StageAdvice"];
        };
        /** Result[Union[ConnectionView, NoneType]] */
        Result_Union_ConnectionView__NoneType__: {
            data: components["schemas"]["ConnectionView"] | null;
        };
        /** Result[Union[dict, NoneType]] */
        Result_Union_dict__NoneType__: {
            /** Data */
            data: {
                [key: string]: unknown;
            } | null;
        };
        /** Result[WorkspaceDashboard] */
        Result_WorkspaceDashboard_: {
            data: components["schemas"]["WorkspaceDashboard"];
        };
        /** Result[dict] */
        Result_dict_: {
            /** Data */
            data: {
                [key: string]: unknown;
            };
        };
        /** Result[dict[Literal['sample', 'csv', 'postgres', 'mssql', 'oracle', 's3', 'azure_blob', 'azure_adls', 'gcs', 'bigquery'], ConnectorSpec]] */
        Result_dict_Literal__sample____csv____postgres____mssql____oracle____s3____azure_blob____azure_adls____gcs____bigquery____ConnectorSpec__: {
            /** Data */
            data: {
                [key: string]: components["schemas"]["ConnectorSpec"];
            };
        };
        /** Result[dict[str, list[str]]] */
        Result_dict_str__list_str___: {
            /** Data */
            data: {
                [key: string]: string[];
            };
        };
        /** Result[list[ReviewItem]] */
        Result_list_ReviewItem__: {
            /** Data */
            data: components["schemas"]["ReviewItem"][];
        };
        /** Result[list[SavedDomain]] */
        Result_list_SavedDomain__: {
            /** Data */
            data: components["schemas"]["SavedDomain"][];
        };
        /** Result[list[SavedOntology]] */
        Result_list_SavedOntology__: {
            /** Data */
            data: components["schemas"]["SavedOntology"][];
        };
        /** Result[list[SessionView]] */
        Result_list_SessionView__: {
            /** Data */
            data: components["schemas"]["SessionView"][];
        };
        /** Result[list[dict]] */
        Result_list_dict__: {
            /** Data */
            data: {
                [key: string]: unknown;
            }[];
        };
        /** Result[list[str]] */
        Result_list_str__: {
            /** Data */
            data: string[];
        };
        /** ReviewItem */
        ReviewItem: {
            /** Item Id */
            item_id: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "class" | "relationship" | "attribute" | "duplicate";
            /** Label */
            label: string;
            /** Payload */
            payload: {
                [key: string]: unknown;
            };
            /** Confidence */
            confidence: number;
            /** Rationale */
            rationale: string;
            /**
             * Status
             * @enum {string}
             */
            status: "valid" | "invalid" | "needs_review";
            /**
             * Problems
             * @default []
             */
            problems: string[];
        };
        /** ReviewRequest */
        ReviewRequest: {
            /** Actor */
            actor: string;
            /** Decisions */
            decisions?: {
                [key: string]: components["schemas"]["Decision"];
            };
            /** Acyclic Relationships */
            acyclic_relationships?: string[];
            /** Watermark Column */
            watermark_column?: string | null;
        };
        /** Rule */
        Rule: {
            /** Column */
            column: string;
            /**
             * Rule
             * @enum {string}
             */
            rule: "non_negative" | "allowed_values";
            /** Values */
            values?: string[] | null;
        };
        /** SaveDraftRequest */
        SaveDraftRequest: {
            /** Name */
            name: string;
            ontology?: components["schemas"]["ApiOntology"] | null;
            /** Expected Revision */
            expected_revision?: string | null;
        };
        /** SavedDomain */
        SavedDomain: {
            /** Project */
            project: string;
            /** Business Questions */
            business_questions: string[];
            /**
             * Scope Notes
             * @default
             */
            scope_notes: string;
            /** Columns In Scope */
            columns_in_scope?: string[];
            /** Tables In Scope */
            tables_in_scope?: string[];
            /** Sensitive Columns */
            sensitive_columns?: string[];
            /** Users */
            users?: string[];
            /** Later List */
            later_list?: string[];
            /** Domain Id */
            domain_id?: string | null;
            /** Name */
            name: string;
            /**
             * Id
             * Format: uuid
             */
            id: string;
        };
        /** SavedOntology */
        SavedOntology: {
            /**
             * Workspace Id
             * Format: uuid
             */
            workspace_id: string;
            /** Workspace Name */
            workspace_name: string;
            /** Ontology Id */
            ontology_id: string;
            /** Name */
            name: string;
            /** Versions */
            versions: components["schemas"]["SavedOntologyVersion"][];
            /** Updated At */
            updated_at?: string | null;
        };
        /** SavedOntologyVersion */
        SavedOntologyVersion: {
            /** Version */
            version: number | null;
            /** Status */
            status: string;
            /** Classes */
            classes: number;
            /** Relationships */
            relationships: number;
        };
        /** SchemaCatalog */
        SchemaCatalog: {
            /** Tables */
            tables: {
                [key: string]: components["schemas"]["TableInfo"];
            };
            /**
             * Source Name
             * @default
             */
            source_name: string;
            /** Source Type */
            source_type?: string | null;
            /** Connection Id */
            connection_id?: string | null;
            /**
             * Extracted At
             * @default
             */
            extracted_at: string;
        };
        /** ScopeRequest */
        ScopeRequest: {
            /** Project */
            project: string;
            /** Business Questions */
            business_questions: string[];
            /**
             * Scope Notes
             * @default
             */
            scope_notes: string;
            /** Columns In Scope */
            columns_in_scope?: string[];
            /** Tables In Scope */
            tables_in_scope?: string[];
            /** Sensitive Columns */
            sensitive_columns?: string[];
            /** Users */
            users?: string[];
            /** Later List */
            later_list?: string[];
            /** Domain Id */
            domain_id?: string | null;
        };
        /** SelectionRequest */
        SelectionRequest: {
            /** Assets */
            assets: string[];
        };
        /** SessionCreate */
        SessionCreate: {
            /** Name */
            name: string;
        };
        /** SessionView */
        SessionView: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Completed Stages */
            completed_stages: number[];
            /** Source Version */
            source_version: number;
            /** Job */
            job: {
                [key: string]: unknown;
            } | null;
            /** Expires In Seconds */
            expires_in_seconds: number;
            summary?: components["schemas"]["WorkspaceSummary"];
            /** Updated At */
            updated_at?: string | null;
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Domain Id */
            domain_id?: string | null;
            /**
             * Reconnect Required
             * @default false
             */
            reconnect_required: boolean;
            /** Historical Stages */
            historical_stages?: number[];
            /** Recovery Issues */
            recovery_issues?: string[];
            /** Snapshot */
            snapshot?: {
                [key: string]: string;
            } | null;
            /** Published Build */
            published_build?: {
                [key: string]: string;
            } | null;
            build_configuration?: components["schemas"]["BuildRequest"] | null;
        };
        /** SnapshotRequest */
        SnapshotRequest: {
            /**
             * Load Neo4J
             * @default false
             */
            load_neo4j: boolean;
        };
        /** StageAdvice */
        StageAdvice: {
            /**
             * Mode
             * @enum {string}
             */
            mode: "ai" | "guide";
            /**
             * Provider
             * @default rules
             * @enum {string}
             */
            provider: "gemini" | "groq" | "rules";
            /** Suggestions */
            suggestions: string[];
            /** Facts */
            facts: {
                [key: string]: boolean | number | string;
            };
            /** Notice */
            notice?: string | null;
        };
        /** StageAdviceRequest */
        StageAdviceRequest: {
            /**
             * Question
             * @default
             */
            question: string;
        };
        /** TableInfo */
        TableInfo: {
            /** Name */
            name: string;
            /** Columns */
            columns: {
                [key: string]: components["schemas"]["ColumnInfo"];
            };
            /**
             * Primary Key
             * @default []
             */
            primary_key: string[];
            /**
             * Foreign Keys
             * @default []
             */
            foreign_keys: components["schemas"]["ForeignKey"][];
            /**
             * Unique Constraints
             * @default []
             */
            unique_constraints: string[][];
            /** Source Path */
            source_path?: string | null;
            /**
             * Asset Kind
             * @default table
             */
            asset_kind: string;
            /** Size Bytes */
            size_bytes?: number | null;
            /**
             * Relationship Origin
             * @default declared
             */
            relationship_origin: string;
            /** Row Estimate */
            row_estimate?: number | null;
        };
        /** TokenResponse */
        TokenResponse: {
            /** Access Token */
            access_token: string;
            /**
             * Token Type
             * @default bearer
             */
            token_type: string;
            user: components["schemas"]["AuthUserView"];
        };
        /** ValidationError */
        ValidationError: {
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
            /** Input */
            input?: unknown;
            /** Context */
            ctx?: Record<string, never>;
        };
        /** WorkspaceDashboard */
        WorkspaceDashboard: {
            /** Workspaces */
            workspaces: components["schemas"]["WorkspaceDirectoryItem"][];
            /** Total Workspaces */
            total_workspaces: number;
            /** Graphs Built */
            graphs_built: number;
            /** Ontologies Created */
            ontologies_created: number | null;
            /** Published Graphs */
            published_graphs: number | null;
        };
        /** WorkspaceDirectoryItem */
        WorkspaceDirectoryItem: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Name */
            name: string;
            /** Completed Stages */
            completed_stages: number[];
            /** Source Version */
            source_version: number;
            /** Job */
            job: {
                [key: string]: unknown;
            } | null;
            /** Expires In Seconds */
            expires_in_seconds: number;
            summary?: components["schemas"]["WorkspaceSummary"];
            /** Updated At */
            updated_at?: string | null;
            /**
             * Active
             * @default true
             */
            active: boolean;
            /** Domain Id */
            domain_id?: string | null;
            /**
             * Reconnect Required
             * @default false
             */
            reconnect_required: boolean;
            /** Historical Stages */
            historical_stages?: number[];
            /** Recovery Issues */
            recovery_issues?: string[];
            /** Snapshot */
            snapshot?: {
                [key: string]: string;
            } | null;
            /** Published Build */
            published_build?: {
                [key: string]: string;
            } | null;
            build_configuration?: components["schemas"]["BuildRequest"] | null;
            /** Graph Source */
            graph_source?: ("memory" | "snapshot") | null;
        };
        /** WorkspaceItem */
        WorkspaceItem: {
            /** Name */
            name: string;
            /**
             * Kind
             * @enum {string}
             */
            kind: "query" | "scene";
            /**
             * Template
             * @default entities
             * @enum {string}
             */
            template: "entities" | "relationships" | "labels" | "types";
            /**
             * Search
             * @default
             */
            search: string;
            /**
             * Label
             * @default
             */
            label: string;
            /**
             * Relationship
             * @default
             */
            relationship: string;
            /**
             * Focus
             * @default
             */
            focus: string;
            /**
             * Hops
             * @default 1
             */
            hops: number;
            /**
             * Layout
             * @default cose
             * @enum {string}
             */
            layout: "cose" | "breadthfirst" | "circle" | "grid" | "concentric";
            /**
             * Cypher
             * @default
             */
            cypher: string;
            /**
             * Property
             * @default
             */
            property: string;
            /**
             * Value
             * @default
             */
            value: string;
        };
        /** WorkspaceSummary */
        WorkspaceSummary: {
            /** Source Type */
            source_type?: string | null;
            /** Source Name */
            source_name?: string | null;
            /**
             * Source Files
             * @default 0
             */
            source_files: number;
            /** Tables */
            tables?: number | null;
            /** Columns */
            columns?: number | null;
            /** Foreign Keys */
            foreign_keys?: number | null;
            /** Table Types */
            table_types?: {
                [key: string]: number;
            };
            /** Nodes */
            nodes?: number | null;
            /** Edges */
            edges?: number | null;
            ontology?: components["schemas"]["OntologySummary"] | null;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    health_api_v1_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
        };
    };
    login_api_v1_login_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenResponse"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    me_api_v1_me_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_AuthUserView_"];
                };
            };
        };
    };
    logout_api_v1_logout_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    stages_api_v1_stages_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
        };
    };
    list_sessions_api_v1_sessions_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_SessionView__"];
                };
            };
        };
    };
    create_api_v1_sessions_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SessionCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SessionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    durable_workspaces_api_v1_workspaces_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_SessionView__"];
                };
            };
        };
    };
    workspace_dashboard_api_v1_workspaces_dashboard_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_WorkspaceDashboard_"];
                };
            };
        };
    };
    reopen_workspace_api_v1_workspaces__session_id__reopen_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SessionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_workspace_api_v1_workspaces__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    read_api_v1_sessions__session_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SessionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    close_api_v1_sessions__session_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_scope_api_v1_sessions__session_id__scope_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Union_dict__NoneType__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    scope_api_v1_sessions__session_id__scope_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScopeRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    events_api_v1_sessions__session_id__events_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    advice_api_v1_sessions__session_id__stage_advice__stage__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                stage: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StageAdviceRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_StageAdvice_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    postgres_api_v1_sessions__session_id__sources_postgres_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostgresRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_api_v1_sessions__session_id__sources_upload_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    files: string[];
                };
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_candidate_api_v1_sessions__session_id__sources_connections_upload_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    files: string[];
                };
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_ConnectionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    status_api_v1_sessions__session_id__sources_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    disconnect_api_v1_sessions__session_id__sources_delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    confirmed_schema_api_v1_sessions__session_id__sources_schema_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_str__list_str___"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    health_api_v1_sessions__session_id__sources_health_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    test_connection_api_v1_sessions__session_id__sources_test_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConnectionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_ConnectionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    locations_api_v1_sessions__session_id__sources_locations_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConnectionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_str__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    connect_api_v1_sessions__session_id__sources_connections_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConnectionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_ConnectionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pending_connection_api_v1_sessions__session_id__sources_connections_candidate_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Union_ConnectionView__NoneType__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    assets_api_v1_sessions__session_id__sources_connections__connection_id__assets_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
                search?: string;
            };
            header?: never;
            path: {
                connection_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_AssetView__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_api_v1_sessions__session_id__sources_connections__connection_id__preview_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                connection_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreviewRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_PreviewView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    select_api_v1_sessions__session_id__sources_connections__connection_id__select_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                connection_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelectionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_ConnectionView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cancel_candidate_api_v1_sessions__session_id__sources_connections__connection_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                connection_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    types_api_v1_source_types_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_Literal__sample____csv____postgres____mssql____oracle____s3____azure_blob____azure_adls____gcs____bigquery____ConnectorSpec__"];
                };
            };
        };
    };
    run_extract_api_v1_sessions__session_id__metadata_extract_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SchemaCatalog_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    catalog_api_v1_sessions__session_id__metadata_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SchemaCatalog_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    tables_api_v1_sessions__session_id__metadata_tables_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    columns_api_v1_sessions__session_id__metadata_columns_get: {
        parameters: {
            query: {
                table: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_api_v1_sessions__session_id__metadata_preview_get: {
        parameters: {
            query: {
                table: string;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    analyze_api_v1_sessions__session_id__metadata_analyze_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    relationships_api_v1_sessions__session_id__metadata_analysis_relationships_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_analysis_api_v1_sessions__session_id__metadata_analysis_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_draft_api_v1_sessions__session_id__ontology_draft_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    replace_draft_api_v1_sessions__session_id__ontology_draft_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OntologyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    draft_api_v1_sessions__session_id__ontology_draft_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DraftRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    designer_api_v1_sessions__session_id__ontology_designer_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_DesignerState_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    check_designer_model_api_v1_sessions__session_id__ontology_designer_check_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OntologyRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_layout_api_v1_sessions__session_id__ontology_designer_layout_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OntologyLayout"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_OntologyLayout_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revert_api_v1_sessions__session_id__ontology_draft_revert_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_api_v1_sessions__session_id__ontology_draft_save_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SaveDraftRequest"] | null;
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_class_api_v1_sessions__session_id__ontology_classes_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ClassRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    attributes_api_v1_sessions__session_id__ontology_classes__class_name__attributes_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                class_name: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AttributesRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_class_api_v1_sessions__session_id__ontology_classes__class_name__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                class_name: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    rename_api_v1_sessions__session_id__ontology_classes__class_name__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                class_name: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenameRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    add_relationship_api_v1_sessions__session_id__ontology_relationships_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RelationshipRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_relationship_api_v1_sessions__session_id__ontology_relationships_delete: {
        parameters: {
            query: {
                key: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_suggestions_api_v1_sessions__session_id__ontology_suggestions_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    suggestions_api_v1_sessions__session_id__ontology_suggestions_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AIRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_ReviewItem__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    skip_api_v1_sessions__session_id__ontology_suggestions_skip_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_api_v1_sessions__session_id__ontology_review_preview_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    apply_review_api_v1_sessions__session_id__ontology_review_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    validate_api_v1_sessions__session_id__ontology_validate_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    validation_result_api_v1_sessions__session_id__ontology_validation_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    approve_api_v1_sessions__session_id__ontology_approve_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ApprovalRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_versions_api_v1_sessions__session_id__ontology_versions_get: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_version_api_v1_sessions__session_id__ontology_versions__version__get: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                version: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    rollback_api_v1_sessions__session_id__ontology_versions__version__rollback_post: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                version: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ActorRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    use_approved_api_v1_sessions__session_id__ontology_use_approved_post: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Ontology_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    audit_api_v1_sessions__session_id__ontology_audit_get: {
        parameters: {
            query: {
                ontology_id: string;
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    pipeline_api_v1_sessions__session_id__builds_pipeline_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    start_api_v1_sessions__session_id__builds_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BuildRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    status_api_v1_sessions__session_id__builds_status_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Union_dict__NoneType__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cancel_api_v1_sessions__session_id__builds__job_id__cancel_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                job_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    result_api_v1_sessions__session_id__builds_stages__stage__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                stage: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    stage_api_v1_sessions__session_id__builds_stages__stage__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                stage: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BuildRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    extracted_api_v1_sessions__session_id__builds_extracted_rows_get: {
        parameters: {
            query: {
                table: string;
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cleaning_api_v1_sessions__session_id__builds_cleaning__kind__get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                kind: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    readiness_api_v1_sessions__session_id__graphs_readiness_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    entity_search_api_v1_sessions__session_id__graphs_entities_get: {
        parameters: {
            query?: {
                ontology_id?: string | null;
                build_id?: string | null;
                q?: string;
                label?: string;
                prefix?: boolean;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    entity_neighborhood_api_v1_sessions__session_id__graphs_entity_neighborhood_get: {
        parameters: {
            query: {
                node_id: string;
                ontology_id?: string | null;
                build_id?: string | null;
                hops?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    question_suggestions_api_v1_sessions__session_id__graphs_questions_suggestions_get: {
        parameters: {
            query?: {
                ontology_id?: string | null;
                build_id?: string | null;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_str__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    question_provider_api_v1_sessions__session_id__graphs_questions_provider_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ask_graph_api_v1_sessions__session_id__graphs_questions_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GraphQuestionRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_GraphAnswer_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_graphml_api_v1_sessions__session_id__graphs_graphml_preview_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_preview_graphml_api_v1_sessions__session_id__graphs_graphml_preview_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    publish_graphml_api_v1_sessions__session_id__graphs_graphml_publish_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_publish_graphml_api_v1_sessions__session_id__graphs_graphml_publish_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    local_intelligence_api_v1_sessions__session_id__graphs_intelligence_get: {
        parameters: {
            query: {
                node_id: string;
                target_label?: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    local_neighborhood_graphml_api_v1_sessions__session_id__graphs_graphml_neighborhood_get: {
        parameters: {
            query: {
                node_id: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    snapshots_api_v1_sessions__session_id__graphs_snapshots_get: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_snapshot_api_v1_sessions__session_id__graphs_snapshots_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SnapshotRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Neo4j publication queued */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    promote_api_v1_sessions__session_id__graphs_snapshots__build_id__current_post: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                build_id: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    download_api_v1_sessions__session_id__graphs_snapshots__build_id__download__artifact__get: {
        parameters: {
            query: {
                ontology_id: string;
            };
            header?: never;
            path: {
                build_id: string;
                artifact: "graph.json.gz" | "graph.graphml" | "manifest.json" | "quarantine.json";
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    data_api_v1_sessions__session_id__graphs_data_get: {
        parameters: {
            query?: {
                ontology_id?: string | null;
                build_id?: string | null;
                limit?: number;
                edge_limit?: number;
                labels?: string[] | null;
                focus?: string | null;
                hops?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_GraphView_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    nodes_api_v1_sessions__session_id__graphs_nodes_get: {
        parameters: {
            query?: {
                ontology_id?: string | null;
                build_id?: string | null;
                search?: string;
                label?: string | null;
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    node_api_v1_sessions__session_id__graphs_node_get: {
        parameters: {
            query: {
                node_id: string;
                ontology_id?: string | null;
                build_id?: string | null;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    path_api_v1_sessions__session_id__graphs_path_get: {
        parameters: {
            query: {
                source: string;
                target: string;
                ontology_id?: string | null;
                build_id?: string | null;
                max_hops?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    metrics_api_v1_sessions__session_id__graphs_metrics_get: {
        parameters: {
            query?: {
                ontology_id?: string | null;
                build_id?: string | null;
                limit?: number;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    entity_search_api_v1_graph_projects__project__versions__version__entities_get: {
        parameters: {
            query?: {
                q?: string;
                label?: string;
                prefix?: boolean;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    entity_neighborhood_api_v1_graph_projects__project__versions__version__entity_neighborhood_get: {
        parameters: {
            query: {
                node_id: string;
                hops?: number;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    projects_api_v1_graph_projects_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
        };
    };
    versions_api_v1_graph_projects__project__versions_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                project: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    members_api_v1_graph_projects__project__members_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    grant_viewer_api_v1_graph_projects__project__members_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    revoke_viewer_api_v1_graph_projects__project__members_delete: {
        parameters: {
            query: {
                username: string;
            };
            header?: never;
            path: {
                project: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    restore_api_v1_graph_projects__project__versions__version__current_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_api_v1_graph_projects__project__versions__version__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    analytics_api_v1_graph_projects__project__versions__version__analytics_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    community_api_v1_graph_projects__project__versions__version__communities__index__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
                index: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_api_v1_graph_projects__project__versions__version__export__format_name__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
                format_name: "json" | "graphml" | "nodes.csv" | "relationships.csv";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    schema_api_v1_graph_projects__project__versions__version__schema_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    health_api_v1_graph_projects__project__health_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    compare_api_v1_graph_projects__project__versions__version__compare_get: {
        parameters: {
            query: {
                baseline: string;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    query_api_v1_graph_projects__project__versions__version__query_get: {
        parameters: {
            query: {
                template: "entities" | "relationships" | "labels" | "types";
                search?: string;
                label?: string;
                kind?: string;
                offset?: number;
                property?: string;
                value?: string;
                limit?: number;
                log_run?: boolean;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    execute_cypher_api_v1_graph_projects__project__versions__version__query_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CypherRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    workspace_items_api_v1_graph_projects__project__versions__version__workspace_items_get: {
        parameters: {
            query: {
                kind: "query" | "scene" | "query_run";
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    store_item_api_v1_graph_projects__project__versions__version__workspace_items_put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WorkspaceItem"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    neighborhood_api_v1_graph_projects__project__versions__version__neighborhood_get: {
        parameters: {
            query: {
                node_id: string;
                hops?: number;
                kind?: string;
                limit?: number;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    query_draft_api_v1_graph_projects__project__versions__version__query_draft_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GraphQuestion"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    intelligence_api_v1_graph_projects__project__versions__version__intelligence_get: {
        parameters: {
            query: {
                node_id: string;
                target_label?: string;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    neighborhood_graphml_api_v1_graph_projects__project__versions__version__graphml_neighborhood_get: {
        parameters: {
            query: {
                node_id: string;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    graph_rag_api_v1_graph_projects__project__versions__version__graph_rag_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnchoredQuestion"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    investigation_api_v1_graph_projects__project__versions__version__investigate_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnchoredQuestion"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    paths_api_v1_graph_projects__project__versions__version__paths_get: {
        parameters: {
            query: {
                source: string;
                target: string;
                limit?: number;
            };
            header?: never;
            path: {
                project: string;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    reconcile_api_v1_sessions__session_id__builds_published_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BuildRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    insights_api_v1_sessions__session_id__insights_get: {
        parameters: {
            query?: {
                table?: string | null;
                dimension?: string | null;
                category?: string | null;
                measure?: string | null;
                date_field?: string | null;
                start?: string | null;
                end?: string | null;
                minimum?: number | null;
                maximum?: number | null;
                interval?: "day" | "week" | "month" | "quarter" | "year";
                entity_type?: string | null;
                ontology_id?: string | null;
                build_id?: string | null;
                refresh?: boolean;
            };
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_InsightsResponse_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    domains_api_v1_domains_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_SavedDomain__"];
                };
            };
        };
    };
    create_domain_api_v1_domains_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DomainRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_SavedDomain_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    ontologies_api_v1_ontologies_get: {
        parameters: {
            query?: {
                workspace_id?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_SavedOntology__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    events_api_v1_audit_events_get: {
        parameters: {
            query?: {
                activity?: boolean;
                workspace_id?: string | null;
                project_id?: string | null;
                graph_version_id?: string | null;
                build_run_id?: string | null;
                category?: ("pipeline" | "change" | "user" | "system" | "issues") | null;
                severity?: ("info" | "success" | "warning" | "error") | null;
                status?: string | null;
                event_type?: string | null;
                actor?: string | null;
                stage_id?: number | null;
                start?: string | null;
                end?: string | null;
                q?: string | null;
                sort?: "newest" | "oldest";
                offset?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    detail_api_v1_audit_events__event_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                event_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    summary_api_v1_audit_summary_get: {
        parameters: {
            query?: {
                activity?: boolean;
                workspace_id?: string | null;
                project_id?: string | null;
                graph_version_id?: string | null;
                build_run_id?: string | null;
                category?: ("pipeline" | "change" | "user" | "system" | "issues") | null;
                severity?: ("info" | "success" | "warning" | "error") | null;
                status?: string | null;
                event_type?: string | null;
                actor?: string | null;
                stage_id?: number | null;
                start?: string | null;
                end?: string | null;
                q?: string | null;
                sort?: "newest" | "oldest";
                offset?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    options_api_v1_audit_options_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
        };
    };
    runs_api_v1_audit_build_runs_get: {
        parameters: {
            query?: {
                activity?: boolean;
                workspace_id?: string | null;
                project_id?: string | null;
                graph_version_id?: string | null;
                build_run_id?: string | null;
                category?: ("pipeline" | "change" | "user" | "system" | "issues") | null;
                severity?: ("info" | "success" | "warning" | "error") | null;
                status?: string | null;
                event_type?: string | null;
                actor?: string | null;
                stage_id?: number | null;
                start?: string | null;
                end?: string | null;
                q?: string | null;
                sort?: "newest" | "oldest";
                offset?: number;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_Page_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_api_v1_audit_export__format_name__get: {
        parameters: {
            query?: {
                activity?: boolean;
                workspace_id?: string | null;
                project_id?: string | null;
                graph_version_id?: string | null;
                build_run_id?: string | null;
                category?: ("pipeline" | "change" | "user" | "system" | "issues") | null;
                severity?: ("info" | "success" | "warning" | "error") | null;
                status?: string | null;
                event_type?: string | null;
                actor?: string | null;
                stage_id?: number | null;
                start?: string | null;
                end?: string | null;
                q?: string | null;
                sort?: "newest" | "oldest";
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                format_name: "csv" | "json";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": unknown;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_documents_api_v1_sessions__session_id__documents_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_api_v1_sessions__session_id__documents_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_list_dict__"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    preview_api_v1_sessions__session_id__documents__identity__preview_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                identity: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    claims_api_v1_sessions__session_id__documents__identity__claims_get: {
        parameters: {
            query?: {
                offset?: number;
                limit?: number;
            };
            header?: never;
            path: {
                identity: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    evidence_api_v1_sessions__session_id__documents__identity__evidence__index__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                identity: string;
                index: number;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    cancel_api_v1_sessions__session_id__documents__identity__cancel_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                identity: string;
                session_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    activate_api_v1_sessions__session_id__documents_activate_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                session_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DocumentSelection"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result_dict_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
