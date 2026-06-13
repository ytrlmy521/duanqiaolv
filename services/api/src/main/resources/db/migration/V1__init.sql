create table device_user (
    device_user_id varchar(40) primary key,
    migrated_to varchar(40),
    created_at timestamp with time zone not null default current_timestamp
);

create table app_user (
    user_id varchar(40) primary key,
    phone varchar(20) unique,
    wechat_unionid varchar(64) unique,
    created_at timestamp with time zone not null default current_timestamp
);

create table assessment (
    assessment_id varchar(40) primary key,
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    mode varchar(10) not null,
    state varchar(24) not null,
    label varchar(100),
    report_version int not null default 0,
    report ${json_type},
    created_at timestamp with time zone not null default current_timestamp,
    completed_at timestamp with time zone
);

create index idx_assessment_owner on assessment(owner_type, owner_id, created_at desc);

create table assessment_image (
    image_id varchar(40) primary key,
    assessment_id varchar(40) not null references assessment(assessment_id),
    slot varchar(12) not null,
    object_key varchar(200) not null,
    upload_status varchar(16) not null,
    quality_status varchar(16) not null,
    detect_slot_status varchar(20),
    selected_for_measurement boolean not null default false,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_image_assessment on assessment_image(assessment_id);

create table quota_account (
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    free_remaining int not null,
    free_reset_at timestamp with time zone not null,
    paid_balance int not null default 0,
    primary key (owner_type, owner_id)
);

create table wallet_txn (
    txn_id varchar(40) primary key,
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    type varchar(12) not null,
    amount int not null,
    ref_assessment varchar(40),
    created_at timestamp with time zone not null default current_timestamp
);
