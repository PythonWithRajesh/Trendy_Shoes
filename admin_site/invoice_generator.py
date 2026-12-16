"""
LISTED SHOES - LUXURY FOOTWEAR TAX INVOICE GENERATOR
Generates clean, vectorized, GST-compliant PDF invoices using ReportLab.
"""

import io
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch, cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT, TA_JUSTIFY


def num_to_words(number):
    """Convert integer to Indian English currency words."""
    try:
        val = int(round(float(number)))
    except Exception:
        return "Rupees Only"

    units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
             "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
             "Seventeen", "Eighteen", "Nineteen"]
    tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

    def convert_below_thousand(n):
        res = ""
        if n >= 100:
            res += units[n // 100] + " Hundred "
            n %= 100
        if n >= 20:
            res += tens[n // 10] + " "
            n %= 10
        if n > 0:
            res += units[n] + " "
        return res.strip()

    if val == 0:
        return "Zero Rupees Only"

    crore = val // 10000000
    val %= 10000000
    lakh = val // 100000
    val %= 100000
    thousand = val // 1000
    val %= 1000
    remainder = val

    words = ""
    if crore > 0:
        words += convert_below_thousand(crore) + " Crore "
    if lakh > 0:
        words += convert_below_thousand(lakh) + " Lakh "
    if thousand > 0:
        words += convert_below_thousand(thousand) + " Thousand "
    if remainder > 0:
        words += convert_below_thousand(remainder) + " "

    return f"INR {words.strip()} Only"


def generate_invoice_pdf(order):
    """
    Generate an official Tax Invoice / Bill of Supply PDF for a given Order instance.
    Returns a bytes object suitable for FileResponse or HTTP attachment.
    """
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    
    # Custom Brand Palette
    brand_primary = colors.HexColor('#1B261D')   # Deep forest green
    brand_accent = colors.HexColor('#059669')    # Vibrant emerald
    gold_accent = colors.HexColor('#D97706')     # Gold
    neutral_dark = colors.HexColor('#111827')    # Dark body text
    neutral_light = colors.HexColor('#F9FAFB')   # Table alt light
    border_color = colors.HexColor('#E5E7EB')    # Subtle grey border

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=brand_primary
    )

    tagline_style = ParagraphStyle(
        'Tagline',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#4B5563')
    )

    h2_style = ParagraphStyle(
        'InvoiceHeader',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=brand_primary,
        alignment=TA_RIGHT
    )

    meta_label = ParagraphStyle(
        'MetaLabel',
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.HexColor('#374151')
    )

    meta_val = ParagraphStyle(
        'MetaVal',
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=neutral_dark
    )

    table_header_style = ParagraphStyle(
        'TH',
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.white,
        alignment=TA_CENTER
    )

    table_cell_style = ParagraphStyle(
        'TD',
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=neutral_dark
    )

    table_cell_bold = ParagraphStyle(
        'TDBold',
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=neutral_dark
    )

    table_cell_right = ParagraphStyle(
        'TDRight',
        fontName='Helvetica',
        fontSize=8.5,
        leading=11,
        textColor=neutral_dark,
        alignment=TA_RIGHT
    )

    table_cell_right_bold = ParagraphStyle(
        'TDRightBold',
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=neutral_dark,
        alignment=TA_RIGHT
    )

    story = []

    # ---------------------------------------------------------
    # 1. HEADER SECTION (Brand & Tax Invoice Title)
    # ---------------------------------------------------------
    header_data = [
        [
            Paragraph("<b>LISTED SHOES</b>", title_style),
            Paragraph("<b>PAYMENT RECEIPT & TAX INVOICE</b>", h2_style)
        ],
        [
            Paragraph(
                "<b>Listed Shoes Marketplace Private Limited</b><br/>"
                "CIN: U52100GJ2026PTC123456 | GSTIN: 24AAACL7890Q1Z5<br/>"
                "Registered Vault: Ring Road, Surat, Gujarat - 395006<br/>"
                "Email: support@listedshoes.com | Web: www.listedshoes.com",
                tagline_style
            ),
            Paragraph(
                f"<b>Invoice No:</b> INV-2026-{order.order_id}<br/>"
                f"<b>Invoice Date:</b> {order.created_at.strftime('%d-%b-%Y')}<br/>"
                f"<b>Original for Recipient</b>",
                ParagraphStyle('InvoiceMetaRight', parent=meta_val, alignment=TA_RIGHT)
            )
        ]
    ]

    header_table = Table(header_data, colWidths=[3.6 * inch, 3.6 * inch])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 8),
    ]))
    story.append(header_table)
    story.append(HRFlowable(width="100%", thickness=1.5, color=brand_primary, spaceBefore=4, spaceAfter=8))

    # ---------------------------------------------------------
    # 2. ORDER DETAILS & BILLING / SHIPPING ADDRESS
    # ---------------------------------------------------------
    order_date_str = order.created_at.strftime('%d-%b-%Y, %I:%M %p')
    pay_status = str(order.payment_status).upper()
    pay_ref = order.payment_reference_id or order.razorpay_order_id or 'RZP-ESCROW-PAID'
    rzp_ord_ref = order.razorpay_order_id or 'N/A'

    order_info_data = [
        [
            Paragraph("<b>ORDER INFORMATION</b>", meta_label),
            Paragraph("<b>PAYMENT & ESCROW STATUS</b>", meta_label)
        ],
        [
            Paragraph(
                f"<b>Order ID:</b> #{order.order_id}<br/>"
                f"<b>Order Date:</b> {order_date_str}<br/>"
                f"<b>Fulfillment:</b> {order.delivery_method}<br/>"
                f"<b>Place of Supply:</b> {order.state or 'Gujarat'} (State Code: 24)",
                meta_val
            ),
            Paragraph(
                f"<b>Payment Mode:</b> {order.payment_method}<br/>"
                f"<b>Payment Status:</b> <font color='#059669'><b>{pay_status}</b></font><br/>"
                f"<b>Payment ID:</b> {pay_ref}<br/>"
                f"<b>Gateway Order ID:</b> {rzp_ord_ref}<br/>"
                f"<b>Escrow Protection:</b> 100% Secured by Listed Shoes",
                meta_val
            )
        ]
    ]
    order_info_table = Table(order_info_data, colWidths=[3.6 * inch, 3.6 * inch])
    order_info_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), neutral_light),
        ('BOX', (0, 0), (-1, -1), 0.75, border_color),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
    ]))
    story.append(order_info_table)
    story.append(Spacer(1, 8))

    # Bill To & Ship To
    customer_addr = f"{order.address_line}<br/>{order.city}, {order.state} - {order.pincode}"
    address_data = [
        [
            Paragraph("<b>BILL TO / SHIP TO (CUSTOMER)</b>", meta_label),
            Paragraph("<b>DISPATCH VAULT & VERIFICATION HUB</b>", meta_label)
        ],
        [
            Paragraph(
                f"<b>{order.full_name}</b><br/>"
                f"{customer_addr}<br/>"
                f"<b>Phone:</b> {order.phone} | <b>Email:</b> {order.email or 'N/A'}",
                meta_val
            ),
            Paragraph(
                "<b>Listed Shoes Authentication Vault #01</b><br/>"
                "Inspected, UV-Tested & Double-Boxed<br/>"
                "Ring Road Sneaker Logistics Center<br/>"
                "Surat, Gujarat - 395006",
                meta_val
            )
        ]
    ]
    addr_table = Table(address_data, colWidths=[3.6 * inch, 3.6 * inch])
    addr_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.white),
        ('BOX', (0, 0), (-1, -1), 0.75, border_color),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(addr_table)
    story.append(Spacer(1, 10))

    # ---------------------------------------------------------
    # 3. LINE ITEMS TABLE
    # ---------------------------------------------------------
    items_header = [
        Paragraph("<b>#</b>", table_header_style),
        Paragraph("<b>Item Description & Brand</b>", table_header_style),
        Paragraph("<b>Size</b>", table_header_style),
        Paragraph("<b>Qty</b>", table_header_style),
        Paragraph("<b>Unit Price (Rs.)</b>", table_header_style),
        Paragraph("<b>Total (Rs.)</b>", table_header_style),
    ]

    items_rows = [items_header]
    items_qs = list(order.items.all())

    if not items_qs:
        # Fallback single row if order has no items attached
        items_rows.append([
            Paragraph("1", table_cell_style),
            Paragraph(f"<b>Luxury Footwear Item</b><br/><font color='#6B7280' size='7.5'>Verified Authentic Deadstock</font>", table_cell_style),
            Paragraph("UK 8", table_cell_style),
            Paragraph("1", table_cell_style),
            Paragraph(f"{float(order.subtotal):,.2f}", table_cell_right),
            Paragraph(f"{float(order.subtotal):,.2f}", table_cell_right_bold),
        ])
    else:
        for idx, item in enumerate(items_qs, start=1):
            item_total = float(item.price) * int(item.quantity)
            desc_text = f"<b>{item.name}</b>"
            if item.brand:
                desc_text += f"<br/><font color='#6B7280' size='7.5'>Brand: {item.brand} · Condition: Verified Authentic</font>"

            items_rows.append([
                Paragraph(str(idx), table_cell_style),
                Paragraph(desc_text, table_cell_style),
                Paragraph(str(item.size), table_cell_style),
                Paragraph(str(item.quantity), table_cell_style),
                Paragraph(f"{float(item.price):,.2f}", table_cell_right),
                Paragraph(f"{item_total:,.2f}", table_cell_right_bold),
            ])

    items_table = Table(
        items_rows,
        colWidths=[0.35 * inch, 3.45 * inch, 0.75 * inch, 0.5 * inch, 1.05 * inch, 1.1 * inch]
    )

    item_table_style = [
        ('BACKGROUND', (0, 0), (-1, 0), brand_primary),
        ('ALIGN', (0, 0), (0, -1), 'CENTER'),
        ('ALIGN', (2, 0), (3, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, border_color),
        ('PADDING', (0, 0), (-1, -1), 5),
    ]

    for i in range(1, len(items_rows)):
        if i % 2 == 0:
            item_table_style.append(('BACKGROUND', (0, i), (-1, i), neutral_light))

    items_table.setStyle(TableStyle(item_table_style))
    story.append(items_table)
    story.append(Spacer(1, 8))

    # ---------------------------------------------------------
    # 4. TAX & TOTAL SUMMARY CALCULATION
    # ---------------------------------------------------------
    subtotal = float(order.subtotal)
    discount = float(order.discount)
    shipping = float(order.shipping)
    grand_total = float(order.total)

    # 18% GST calculation (embedded in subtotal)
    # Taxable Value = Subtotal / 1.18, GST = Subtotal - Taxable Value
    taxable_val = round(subtotal / 1.18, 2)
    total_tax = round(subtotal - taxable_val, 2)
    cgst = round(total_tax / 2, 2)
    sgst = round(total_tax - cgst, 2)

    summary_rows = [
        [
            Paragraph("<b>Taxable Base Amount:</b>", meta_val),
            Paragraph(f"Rs. {taxable_val:,.2f}", table_cell_right)
        ],
        [
            Paragraph("<b>Central GST (CGST @ 9%):</b>", meta_val),
            Paragraph(f"Rs. {cgst:,.2f}", table_cell_right)
        ],
        [
            Paragraph("<b>State GST (SGST @ 9%):</b>", meta_val),
            Paragraph(f"Rs. {sgst:,.2f}", table_cell_right)
        ],
    ]

    if discount > 0:
        summary_rows.append([
            Paragraph("<b>Promotional Discount:</b>", meta_val),
            Paragraph(f"<font color='#059669'>-Rs. {discount:,.2f}</font>", table_cell_right)
        ])

    summary_rows.append([
        Paragraph("<b>Insured Express Shipping:</b>", meta_val),
        Paragraph("FREE" if shipping == 0 else f"Rs. {shipping:,.2f}", table_cell_right)
    ])

    summary_rows.append([
        Paragraph("<b>GRAND TOTAL (INCL. TAXES):</b>", ParagraphStyle('GrandTotalLabel', parent=meta_label, fontSize=9.5, textColor=brand_primary)),
        Paragraph(f"<b>Rs. {grand_total:,.2f}</b>", ParagraphStyle('GrandTotalVal', parent=table_cell_right_bold, fontSize=11, textColor=brand_primary))
    ])

    summary_table = Table(summary_rows, colWidths=[2.2 * inch, 1.3 * inch])
    summary_table.setStyle(TableStyle([
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('PADDING', (0, 0), (-1, -1), 3),
        ('LINEABOVE', (0, -1), (-1, -1), 1, brand_primary),
        ('BACKGROUND', (0, -1), (-1, -1), neutral_light),
    ]))

    # Wrap summary and words in two-column bottom layout
    amount_words = num_to_words(grand_total)
    left_notes = [
        [Paragraph("<b>Amount in Words:</b>", meta_label)],
        [Paragraph(f"<i>{amount_words}</i>", meta_val)],
        [Spacer(1, 4)],
        [Paragraph(
            "<b>Terms & Authenticity Guarantee:</b><br/>"
            "• All sneakers are verified authentic by multi-point physical inspection.<br/>"
            "• Buyer funds held in escrow under Listed Shoes Buyer Protection.<br/>"
            "• Return window valid up to 48 hours post verified delivery arrival.",
            ParagraphStyle('TermsStyle', parent=tagline_style, fontSize=7.5, leading=10)
        )]
    ]
    left_table = Table(left_notes, colWidths=[3.7 * inch])
    left_table.setStyle(TableStyle([
        ('PADDING', (0, 0), (-1, -1), 0),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
    ]))

    bottom_grid = [
        [left_table, summary_table]
    ]
    bottom_table = Table(bottom_grid, colWidths=[3.7 * inch, 3.5 * inch])
    bottom_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 0),
    ]))

    story.append(bottom_table)
    story.append(Spacer(1, 14))

    # ---------------------------------------------------------
    # 5. FOOTER & DIGITAL AUTHENTICATION SEAL
    # ---------------------------------------------------------
    footer_text = (
        "<b>Listed Shoes Verified Authentic Footwear Escrow Platform</b><br/>"
        "This is an electronically generated and authorized tax invoice under the Information Technology Act, 2000 "
        "and does not require physical signature."
    )
    story.append(HRFlowable(width="100%", thickness=0.75, color=border_color, spaceBefore=4, spaceAfter=6))
    story.append(Paragraph(footer_text, ParagraphStyle('Footer', parent=tagline_style, alignment=TA_CENTER, fontSize=7.5, leading=10)))

    # Build PDF
    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()
