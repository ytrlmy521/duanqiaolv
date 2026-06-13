create table product (
    product_id varchar(40) primary key,
    title varchar(100) not null,
    credits int not null,
    amount_fen int not null,
    active boolean not null default true,
    sort int not null default 0
);

insert into product (product_id, title, credits, amount_fen, active, sort) values
    ('p10', '10 次包', 10, 1990, true, 1),
    ('p50', '50 次包', 50, 8990, true, 2);

create table purchase_order (
    order_id varchar(40) primary key,
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    product_id varchar(40) not null,
    channel varchar(10) not null,
    amount_fen int not null,
    credits int not null,
    status varchar(12) not null,
    out_trade_no varchar(64),
    paid_at timestamp with time zone,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_order_owner on purchase_order(owner_type, owner_id, created_at desc);
create unique index uk_order_out_trade_no on purchase_order(out_trade_no);
