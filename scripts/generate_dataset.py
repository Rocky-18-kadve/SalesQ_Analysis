"""Deterministic synthetic sales dataset generator for SalesIQ (1,200 records).

Generates sample_sales.csv with guaranteed financial consistency:
    Sales  = round(Quantity * Unit_Price * (1 - Discount), 2)
    Profit = round(Sales - (Quantity * Cost_Price), 2)
"""

import csv
import datetime
import math
import random
from pathlib import Path


def generate_sample_sales(output_path: str = "sample_sales.csv", num_records: int = 1200, seed: int = 42) -> None:
    rng = random.Random(seed)

    # Regions -> States -> Cities with realistic demand weights
    geo_hierarchy = [
        ("West", "Maharashtra", ["Mumbai", "Pune", "Nagpur"], 0.19),
        ("West", "Gujarat", ["Ahmedabad", "Surat"], 0.10),
        ("West", "Rajasthan", ["Jaipur", "Udaipur"], 0.06),
        ("South", "Karnataka", ["Bengaluru", "Mysuru"], 0.16),
        ("South", "Tamil Nadu", ["Chennai", "Coimbatore"], 0.11),
        ("South", "Telangana", ["Hyderabad", "Warangal"], 0.09),
        ("South", "Kerala", ["Kochi", "Thiruvananthapuram"], 0.05),
        ("North", "Delhi NCR", ["New Delhi", "Gurugram", "Noida"], 0.14),
        ("North", "Uttar Pradesh", ["Lucknow", "Kanpur"], 0.04),
        ("North", "Punjab", ["Chandigarh", "Ludhiana"], 0.03),
        ("East", "West Bengal", ["Kolkata", "Siliguri"], 0.07),
        ("East", "Odisha", ["Bhubaneswar", "Cuttack"], 0.04),
        ("East", "Assam", ["Guwahati"], 0.02),
    ]
    geo_weights = [g[3] for g in geo_hierarchy]

    # Product catalog: (Product_Name, Category, Sub_Category, Unit_Price, Cost_Price, is_loss_leader)
    catalog = [
        # Technology
        ("AeroBook Pro 14 Laptop", "Technology", "Laptops", 68500.0, 51200.0, False),
        ("ThinkCore Ultra 15 Laptop", "Technology", "Laptops", 74900.0, 56800.0, False),
        ("PixelView 27 4K Monitor", "Technology", "Monitors", 28400.0, 20600.0, False),
        ("NovaTab 11 Pro Tablet", "Technology", "Tablets", 34200.0, 25500.0, False),
        ("ClearWave ANC Headphones", "Technology", "Accessories", 8900.0, 5400.0, False),
        ("MechKey Pro Wireless Keyboard", "Technology", "Accessories", 5200.0, 3150.0, False),
        ("SmartDock USB-C Hub", "Technology", "Accessories", 3800.0, 2300.0, False),
        ("Legacy LaserJet Entry Printer", "Technology", "Printers", 14200.0, 12900.0, True),  # Loss-prone on discount
        # Furniture
        ("ErgoMesh Executive Chair", "Furniture", "Chairs", 18500.0, 12600.0, False),
        ("Vertex Sit-Stand Desk", "Furniture", "Tables", 31500.0, 22400.0, False),
        ("Nordic Oak Conference Table", "Furniture", "Tables", 48000.0, 41500.0, True),  # High shipping/cost loss-prone
        ("Modular Steel Filing Cabinet", "Furniture", "Storage", 12800.0, 8900.0, False),
        ("Acoustic Office Partition Panel", "Furniture", "Storage", 9400.0, 6800.0, False),
        ("Velvet Lounge Visitor Sofa", "Furniture", "Seating", 26500.0, 23200.0, True),  # Loss-prone
        ("Compact Workstation Desk", "Furniture", "Tables", 14900.0, 10200.0, False),
        # Office Supplies
        ("Executive Leather Organizer", "Office Supplies", "Stationery", 2400.0, 1320.0, False),
        ("A4 Copier Paper Box (5 Reams)", "Office Supplies", "Paper", 1850.0, 1180.0, False),
        ("Heavy-Duty Cross-Cut Shredder", "Office Supplies", "Appliances", 9200.0, 6100.0, False),
        ("Thermal Label Maker Pro", "Office Supplies", "Binders & Labels", 4600.0, 2950.0, False),
        ("Archival Ring Binder Pack (12)", "Office Supplies", "Binders & Labels", 1650.0, 960.0, False),
        ("Whiteboard Glass Wall Panel", "Office Supplies", "Presentation", 7800.0, 4900.0, False),
        ("Bulk Gel Pen Cartridge Pack", "Office Supplies", "Stationery", 950.0, 520.0, False),
        ("Economy Laminator Kit", "Office Supplies", "Appliances", 3600.0, 3250.0, True),  # Loss-prone
        # Home & Appliances
        ("PureAir HEPA-13 Purifier", "Home & Appliances", "Air Care", 16400.0, 11100.0, False),
        ("BrewMaster Espresso Machine", "Home & Appliances", "Kitchen", 22900.0, 15800.0, False),
        ("SmartLED Ambient Desk Lamp", "Home & Appliances", "Lighting", 3400.0, 1950.0, False),
        ("Inverter Cordless Vacuum", "Home & Appliances", "Cleaning", 19800.0, 14100.0, False),
        ("Digital Kettle & Tea Infuser", "Home & Appliances", "Kitchen", 4200.0, 2500.0, False),
        ("Smart Surge Power Strip", "Home & Appliances", "Lighting", 2100.0, 1180.0, False),
        ("Compact Mini Bar Fridge", "Home & Appliances", "Kitchen", 15900.0, 11400.0, False),
    ]

    first_names = [
        "Aarav", "Ananya", "Vikram", "Priya", "Rohan", "Meera", "Siddharth", "Kavya",
        "Arjun", "Neha", "Aditya", "Divya", "Karan", "Sneha", "Rahul", "Ishita",
        "Nikhil", "Pooja", "Manish", "Ritu", "Deepak", "Shreya", "Varun", "Tanvi",
        "Gaurav", "Nandini", "Pranav", "Aishwarya", "Suresh", "Lakshmi", "Rajesh", "Swati",
        "Harsh", "Kriti", "Abhishek", "Aditi", "Vivek", "Bhavna", "Tarun", "Sonal",
    ]
    last_names = [
        "Sharma", "Verma", "Patel", "Iyer", "Nair", "Deshmukh", "Kulkarni", "Reddy",
        "Gupta", "Mehta", "Joshi", "Rao", "Chatterjee", "Banerjee", "Singh", "Kapoor",
        "Malhotra", "Bhat", "Menon", "Subramanian", "Agarwal", "Khanna", "Pillai", "Bose",
        "Saxena", "Choudhary", "Mishra", "Trivedi", "Jain", "Desai",
    ]

    # Build 260 unique customers with weighted repeat likelihood (VIPs buy more often)
    customers = []
    used_names = set()
    for i in range(1, 261):
        while True:
            full_name = f"{rng.choice(first_names)} {rng.choice(last_names)}"
            if full_name not in used_names:
                used_names.add(full_name)
                break
        # Pareto-like purchase propensity
        weight = 6.0 if i <= 25 else (2.5 if i <= 95 else 1.0)
        preferred_geo = rng.choices(geo_hierarchy, weights=geo_weights, k=1)[0]
        customers.append((f"CUST-{1000 + i}", full_name, weight, preferred_geo))

    cust_weights = [c[2] for c in customers]
    payment_methods = ["UPI", "Credit Card", "Debit Card", "Net Banking", "Cash on Delivery"]
    payment_weights = [0.38, 0.27, 0.16, 0.12, 0.07]

    # Date range: Jan 1, 2024 to Nov 30, 2026 (35 full calendar months for clean MoM/YoY & ML forecasting)
    start_date = datetime.date(2024, 1, 1)
    end_date = datetime.date(2026, 11, 30)
    total_days = (end_date - start_date).days

    # Generate dates with realistic upward trend + Q4 festive seasonality + weekday cadence
    day_candidates = [start_date + datetime.timedelta(days=d) for d in range(total_days + 1)]
    day_weights = []
    for idx, d in enumerate(day_candidates):
        trend = 1.0 + 0.45 * (idx / total_days)
        # Diwali/Q4 surge (Oct-Nov-Dec) & Q1 dip (Feb)
        seasonal = 1.0 + 0.28 * math.sin(2 * math.pi * (d.timetuple().tm_yday - 210) / 365.25)
        if d.month in (10, 11):
            seasonal *= 1.32
        elif d.month == 2:
            seasonal *= 0.84
        # Slight weekend boost
        dow_factor = 1.15 if d.weekday() in (4, 5) else 1.0
        day_weights.append(trend * seasonal * dow_factor)

    chosen_dates = sorted(rng.choices(day_candidates, weights=day_weights, k=num_records))

    rows = []
    for idx, order_date in enumerate(chosen_dates, start=1):
        order_id = f"ORD-{order_date.year}-{idx:05d}"
        cust_id, cust_name, _, cust_geo = rng.choices(customers, weights=cust_weights, k=1)[0]

        # 85% orders from customer's home geo, 15% elsewhere
        geo = cust_geo if rng.random() < 0.85 else rng.choices(geo_hierarchy, weights=geo_weights, k=1)[0]
        region, state, cities, _ = geo
        city = rng.choice(cities)

        product_name, category, sub_category, base_price, base_cost, is_loss_leader = rng.choice(catalog)

        # Mild realistic price drift over 3 years (+0% to +4%)
        year_drift = 1.0 + 0.02 * (order_date.year - 2024)
        unit_price = round(base_price * year_drift, 2)
        cost_price = round(base_cost * year_drift, 2)

        # Quantity distribution
        if unit_price >= 30000:
            quantity = rng.choices([1, 2, 3, 4], weights=[0.55, 0.28, 0.12, 0.05], k=1)[0]
        elif unit_price >= 10000:
            quantity = rng.choices([1, 2, 3, 4, 5], weights=[0.38, 0.30, 0.18, 0.09, 0.05], k=1)[0]
        else:
            quantity = rng.choices([1, 2, 3, 4, 5, 6, 8, 10], weights=[0.18, 0.22, 0.20, 0.14, 0.10, 0.08, 0.05, 0.03], k=1)[0]

        # Discount rates (loss-leaders often see heavy promotional clearance discounts -> negative profit)
        if is_loss_leader:
            discount = rng.choices([0.15, 0.20, 0.25, 0.30], weights=[0.20, 0.35, 0.30, 0.15], k=1)[0]
        else:
            # Slightly higher discounts during Oct/Nov festive sales
            if order_date.month in (10, 11):
                discount = rng.choices([0.0, 0.05, 0.10, 0.15, 0.20], weights=[0.15, 0.25, 0.32, 0.20, 0.08], k=1)[0]
            else:
                discount = rng.choices([0.0, 0.05, 0.10, 0.15], weights=[0.42, 0.30, 0.20, 0.08], k=1)[0]

        # Introduce 3 realistic anomalous bulk B2B corporate spike orders for Smart Insights anomaly detection
        if idx in (412, 835, 1124):
            product_name, category, sub_category, base_price, base_cost, _ = catalog[0]
            unit_price = round(base_price * year_drift, 2)
            cost_price = round(base_cost * year_drift, 2)
            quantity = 18
            discount = 0.05

        sales = round(quantity * unit_price * (1.0 - discount), 2)
        total_cost = round(quantity * cost_price, 2)
        profit = round(sales - total_cost, 2)
        payment_method = rng.choices(payment_methods, weights=payment_weights, k=1)[0]

        rows.append({
            "Order_ID": order_id,
            "Order_Date": order_date.isoformat(),
            "Customer_ID": cust_id,
            "Customer_Name": cust_name,
            "Product_Name": product_name,
            "Category": category,
            "Sub_Category": sub_category,
            "Quantity": quantity,
            "Unit_Price": f"{unit_price:.2f}",
            "Cost_Price": f"{cost_price:.2f}",
            "Discount": f"{discount:.2f}",
            "Sales": f"{sales:.2f}",
            "Profit": f"{profit:.2f}",
            "City": city,
            "State": state,
            "Region": region,
            "Payment_Method": payment_method,
        })

    fieldnames = [
        "Order_ID", "Order_Date", "Customer_ID", "Customer_Name",
        "Product_Name", "Category", "Sub_Category", "Quantity",
        "Unit_Price", "Cost_Price", "Discount", "Sales", "Profit",
        "City", "State", "Region", "Payment_Method",
    ]

    output = Path(output_path)
    with output.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Generated {len(rows)} consistent sales records at {output.resolve()}")


if __name__ == "__main__":
    generate_sample_sales()
